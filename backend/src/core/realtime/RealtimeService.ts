import { injectable } from 'inversify';
import type {
  RealtimeEvent,
  RealtimeOperation,
  RealtimeResource,
} from '@inscriva/common/realtime';
import { RESOURCE_VIEW_PERMISSION } from '@inscriva/common/realtime';
import type { RealtimeBus, RealtimeListener } from '#core/realtime/RealtimeBus';
import { MemoryRealtimeBus } from '#core/realtime/MemoryRealtimeBus';
import { RedisRealtimeBus } from '#core/realtime/RedisRealtimeBus';
import { getRequestContext } from '#core/context/requestContext';
import { Config } from '#core/ioc/decorators';
import type { AppConfig } from '#config';
import logger from '#core/logger';
import { metrics } from '#core/metrics/metrics.registry';

const subscribers = metrics.upDownCounter({
  name: 'inscriva.realtime.subscribers',
  description: 'Live-update streams open on this instance.',
  unit: '{subscriber}',
});

const published = metrics.counter<'outcome'>({
  name: 'inscriva.realtime.events',
  description: 'Live-update events published by this instance, by outcome.',
  unit: '{event}',
  labels: ['outcome'],
});

@injectable()
export class RealtimeService {
  private readonly bus: RealtimeBus;

  public constructor(@Config() config: AppConfig) {
    // `config.realtime.driver` defaults to redis when the queue driver is
    // redis (multi-instance deployment) and memory otherwise; REALTIME_DRIVER
    // overrides (e.g. multi-instance with the database queue driver).
    this.bus =
      config.realtime.driver === 'redis'
        ? new RedisRealtimeBus()
        : new MemoryRealtimeBus();

    logger.info(`Using ${this.bus.type} realtime bus`);
  }

  /** The active bus driver (diagnostics). */
  get busType(): string {
    return this.bus.type;
  }

  /**
   * Publish an invalidation event for a resource change within a event.
   *
   * Best-effort: the triggering action has already committed, so a failure to
   * notify must never fail the caller. Errors are logged and swallowed.
   */
  async emit(
    eventId: string,
    resource: RealtimeResource,
    id: string,
    operation: Exclude<RealtimeOperation, 'invalidated'>,
  ): Promise<void> {
    await this.publish(eventId, { resource, id, operation });
  }

  /**
   * Publish a collection-level invalidation for a resource within a event:
   * "something about this collection changed — refetch the list". Used for
   * bulk operations where per-entity events would trigger a refetch stampede.
   */
  async emitInvalidation(
    eventId: string,
    resource: RealtimeResource,
  ): Promise<void> {
    await this.publish(eventId, {
      resource,
      id: null,
      operation: 'invalidated',
    });
  }

  private async publish(
    eventId: string,
    event: Pick<RealtimeEvent, 'resource' | 'id' | 'operation'>,
  ): Promise<void> {
    try {
      await this.bus.publish(eventId, {
        ...event,
        requiredPermission: RESOURCE_VIEW_PERMISSION[event.resource],
        // Ambient request context: set for emits inside an HTTP request,
        // undefined for non-HTTP paths (queue jobs, scheduler) — those changes
        // must reach every client, including the originator's other state.
        origin: getRequestContext()?.clientId,
        at: new Date().toISOString(),
      });
      published.add(1, { outcome: 'published' });
    } catch (err) {
      published.add(1, { outcome: 'failed' });
      logger.error({ err }, 'Failed to emit realtime event');
    }
  }

  /** Subscribe to a event's events. Returns an unsubscribe function. */
  subscribe(eventId: string, listener: RealtimeListener): () => void {
    const unsubscribe = this.bus.subscribe(eventId, listener);
    subscribers.add(1);

    let subscribed = true;
    return () => {
      // Callers may unsubscribe more than once (close and error both fire).
      if (subscribed) {
        subscribed = false;
        subscribers.add(-1);
      }
      unsubscribe();
    };
  }

  async shutdown(): Promise<void> {
    await this.bus.close();
  }
}
