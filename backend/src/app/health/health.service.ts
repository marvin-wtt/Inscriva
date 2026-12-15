import { inject, injectable } from 'inversify';
import { QueueManager } from '#core/queue/QueueManager';
import { BaseService } from '#core/base/BaseService';
import { metrics } from '#core/metrics/metrics.registry';
import { withTimeout } from '#utils/promiseUtils';
import config from '#config/index';

type CheckResult = 'ok' | 'error';

/**
 * Public and unauthenticated: whether the app can serve, and which release it
 * runs. Queue names, job counts and memory are in the metrics, which stay
 * internal.
 */
export interface HealthStatus {
  status: 'ok' | 'degraded';
  version: string;
  checks: {
    database: CheckResult;
    queues: CheckResult;
  };
}

// A store that hangs fails the check quickly, within Docker's 5 s timeout.
const CHECK_TIMEOUT_MS = 3000;

const healthChecks = metrics.counter<'outcome'>({
  name: 'inscriva.health.checks',
  description:
    'Health checks run, by outcome: passed, or failed when the database or ' +
    'a queue could not be reached.',
  unit: '{check}',
  labels: ['outcome'],
});

async function check(probe: () => Promise<unknown>): Promise<CheckResult> {
  try {
    await withTimeout(probe(), CHECK_TIMEOUT_MS, 'Health check timed out');
    return 'ok';
  } catch {
    return 'error';
  }
}

@injectable()
export class HealthService extends BaseService {
  constructor(
    @inject(QueueManager) private readonly queueManager: QueueManager,
  ) {
    super();
  }

  async check(): Promise<HealthStatus> {
    const [database, queues] = await Promise.all([
      check(() => this.prisma.$queryRaw`SELECT 1`),
      check(() =>
        Promise.all(this.queueManager.all().map((queue) => queue.ping())),
      ),
    ]);

    const healthy = database === 'ok' && queues === 'ok';
    healthChecks.add(1, { outcome: healthy ? 'passed' : 'failed' });

    return {
      status: healthy ? 'ok' : 'degraded',
      version: config.version,
      checks: { database, queues },
    };
  }
}
