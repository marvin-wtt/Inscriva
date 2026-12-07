import { errorTrackingRegistry } from '#core/errorTracking/errorTracking.registry';
import type { ErrorContext } from '#core/errorTracking/errorTracker.types';

// Pino's numeric `error` level; `fatal` (60) is reported too.
const ERROR_LEVEL = 50;

// Pino takes an Error either as the sole object (`logger.error(err)`) or under
// `err` (`logger.error({ err }, 'msg')`). Anything else carries no Error to report.
const extractError = (args: unknown[]): Error | undefined => {
  const [first] = args;
  if (first instanceof Error) {
    return first;
  }

  if (typeof first === 'object' && first !== null && 'err' in first) {
    const { err } = first;
    return err instanceof Error ? err : undefined;
  }

  return undefined;
};

/**
 * Centralizes error reporting behind the logger instead of scattering
 * tracker calls through business code: anything logged at `error` level or
 * above that carries an Error is reported to every configured tracker.
 *
 * Runs synchronously inside the log call (a pino `logMethod` hook), so the
 * caller's job and request context are still active for `context()`.
 * Inert until ErrorTrackingModule configures a tracker.
 */
export function reportLoggedError(
  args: unknown[],
  level: number,
  context: () => ErrorContext,
): void {
  if (level < ERROR_LEVEL) {
    return;
  }

  const error = extractError(args);
  if (error) {
    errorTrackingRegistry.captureException(error, context());
  }
}
