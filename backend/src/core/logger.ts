import pino, { type DestinationStream, type LoggerOptions } from 'pino';
import pretty from 'pino-pretty';
import config from '#config/index';
import { reportLoggedError } from '#core/errorTracking/errorTracking.hook';
import { getJobContext, type JobContext } from '#core/context/jobContext';
import { getRequestContext } from '#core/context/requestContext';

/**
 * Ambient fields stamped onto every entry, read from the job and request
 * contexts (AsyncLocalStorage). The mixin runs synchronously inside the log
 * call, so the caller's context is still active. Fields the call passes
 * itself take precedence.
 */
export function contextFields(): Record<string, unknown> {
  const fields: Record<string, unknown> = {};

  const job = getJobContext();
  if (job) {
    fields.job = job;
  }

  const request = getRequestContext();
  if (request) {
    fields.requestId = request.requestId;
    if (request.userId) {
      fields.userId = request.userId;
    }
  }

  return fields;
}

export function formatJobTag(job: JobContext): string {
  if (job.source === 'scheduler') {
    return `[cron ${job.name}]`;
  }

  const id = job.id ? `#${job.id}` : '';
  const attempt = job.attempt ? ` attempt ${job.attempt.toString()}` : '';
  return `[job ${job.queue ?? '?'}/${job.name}${id}${attempt}]`;
}

const isDevEnv = config.env === 'development';

export const loggerOptions: LoggerOptions = {
  level: config.log.level ?? (isDevEnv ? 'debug' : 'info'),
  // Level names rather than numbers: the lines are read by people, too.
  formatters: {
    level: (label) => ({ level: label }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  mixin: contextFields,
  hooks: {
    logMethod(args, method, level) {
      reportLoggedError(args, level, () => {
        const request = getRequestContext();
        return {
          job: getJobContext(),
          requestId: request?.requestId,
        };
      });
      method.apply(this, args);
    },
  },
};

// One line per entry in development, tagged with the job it ran in; the request
// log's own fields are already in its message.
function devDestination(): DestinationStream {
  return pretty({
    sync: true,
    colorize: true,
    translateTime: 'SYS:HH:MM:ss.l',
    ignore: 'pid,hostname,job,requestId,userId,req,res,responseTime,durationMs',
    messageFormat: (log, messageKey) => {
      const job = log.job as JobContext | undefined;
      const tag = job ? `${formatJobTag(job)} ` : '';
      return `${tag}${String(log[messageKey])}`;
    },
  });
}

// JSON lines to stdout everywhere else, written synchronously: nothing is lost
// when the process exits right after logging.
const logger = pino(
  loggerOptions,
  isDevEnv ? devDestination() : pino.destination({ dest: 1, sync: true }),
);

export type Logger = typeof logger;

export default logger;
