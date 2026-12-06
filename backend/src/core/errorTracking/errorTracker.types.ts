import type { JobContext } from '#core/context/jobContext';

export interface ErrorContext {
  job?: JobContext;
  /** The request the error occurred in; matches its log lines and `X-Request-Id`. */
  requestId?: string;
}

export interface ErrorTracker {
  name(): string;

  captureException(
    error: unknown,
    context?: ErrorContext,
  ): Promise<void> | void;

  /**
   * Best-effort reachability/config check run once at boot. Omit on a
   * tracker that has no meaningful way to check (e.g. one with nothing to
   * reach over the network).
   */
  isAvailable?(): Promise<boolean> | boolean;

  /**
   * Waits up to `timeoutMs` for captured exceptions still being sent. Called
   * before the process exits. Omit on a tracker that sends synchronously.
   */
  flush?(timeoutMs: number): Promise<void>;
}
