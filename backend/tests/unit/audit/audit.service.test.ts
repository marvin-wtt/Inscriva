import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditLog } from '#generated/prisma/client.js';
import type { AuditDetails } from '@inscriva/common/entities';
import { AuditService } from '#app/audit/audit.service';
import type { AuditChangePolicy, AuditSubject } from '#app/audit/audit.policy';
import { modelMock } from '../utils/orm-mock.js';
import { runWithRequestContext } from '#core/context/requestContext';

const AuditLogs = modelMock();
vi.mock('#core/database/orm.client', () => ({
  models: () => ({ AuditLog: AuditLogs }),
}));

const service = new AuditService();

beforeEach(() => {
  vi.clearAllMocks();
  AuditLogs.first.mockResolvedValue(null);
});

const WINDOW_MS = 5 * 60 * 1000;

const policy = (details: AuditDetails): AuditChangePolicy<unknown> => ({
  entityType: 'event',
  locate: () => ({ entityId: 'event-1', eventId: 'event-1' }),
  details: () => details,
});

function latestEntry(overrides: Partial<AuditLog> = {}): AuditLog {
  return {
    id: 'log-1',
    action: 'updated',
    entityType: 'event',
    entityId: 'event-1',
    eventId: 'event-1',
    actorId: 'user-1',
    details: { changedFields: ['name'] },
    createdAt: new Date(Date.now() - 60_000),
    ...overrides,
  } as AuditLog;
}

// Runs `fn` as if inside a request authenticated as `userId`.
function asUser<T>(userId: string | undefined, fn: () => Promise<T>) {
  return new Promise<T>((resolve, reject) => {
    runWithRequestContext({ requestId: 'req-1', userId }, () => {
      fn().then(resolve, reject);
    });
  });
}

describe('AuditService.updated', () => {
  const change = (details: AuditDetails, coalesce = true) =>
    service.updated(
      policy(details),
      {},
      {},
      coalesce ? { coalesceWithinMs: WINDOW_MS } : {},
    );

  it('skips an edit that changed nothing', async () => {
    await asUser('user-1', () => change({}));

    expect(AuditLogs.create).not.toHaveBeenCalled();
    expect(AuditLogs.updateAndCount).not.toHaveBeenCalled();
  });

  it("merges into the same actor's recent entry", async () => {
    AuditLogs.first.mockResolvedValue(latestEntry());

    await asUser('user-1', () => change({ changedFields: ['location'] }));

    expect(AuditLogs.create).not.toHaveBeenCalled();
    expect(AuditLogs.updateAndCount).toHaveBeenCalledWith({
      details: { changedFields: ['location', 'name'] },
    });
    expect(AuditLogs.where).toHaveBeenLastCalledWith({ id: 'log-1' });
  });

  it("starts a new entry after another actor's edit", async () => {
    AuditLogs.first.mockResolvedValue(latestEntry({ actorId: 'user-2' }));

    await asUser('user-1', () => change({ changedFields: ['location'] }));

    expect(AuditLogs.updateAndCount).not.toHaveBeenCalled();
    expect(AuditLogs.create).toHaveBeenCalledOnce();
  });

  it('starts a new entry once the window has passed', async () => {
    AuditLogs.first.mockResolvedValue(
      latestEntry({ createdAt: new Date(Date.now() - WINDOW_MS - 1000) }),
    );

    await asUser('user-1', () => change({ changedFields: ['location'] }));

    expect(AuditLogs.updateAndCount).not.toHaveBeenCalled();
    expect(AuditLogs.create).toHaveBeenCalledOnce();
  });

  it('never merges system edits', async () => {
    await asUser(undefined, () => change({ changedFields: ['location'] }));

    expect(AuditLogs.first).not.toHaveBeenCalled();
    expect(AuditLogs.create).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: null }),
    );
  });

  it('only merges when asked to', async () => {
    AuditLogs.first.mockResolvedValue(latestEntry());

    await asUser('user-1', () =>
      change({ changedFields: ['location'] }, false),
    );

    expect(AuditLogs.first).not.toHaveBeenCalled();
    expect(AuditLogs.create).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: 'user-1' }),
    );
  });
});

describe('AuditService.recordFor', () => {
  const subject = (
    identity?: AuditSubject<{ id: string }>['identity'],
  ): AuditSubject<{ id: string }> => ({
    entityType: 'registration',
    locate: (entity) => ({ entityId: entity.id, eventId: 'event-1' }),
    identity,
  });

  it('files the entry where the subject locates it, with its identity', async () => {
    await asUser('user-1', () =>
      service.deleted(
        subject(() => ({ context: { status: 'PENDING' } })),
        { id: 'reg-1' },
        { details: { reason: 'duplicate' } },
      ),
    );

    expect(AuditLogs.create).toHaveBeenCalledWith({
      action: 'deleted',
      entityType: 'registration',
      entityId: 'reg-1',
      eventId: 'event-1',
      actorId: 'user-1',
      details: { context: { status: 'PENDING' }, reason: 'duplicate' },
    });
  });

  it('stores no details when there are none, and honours an actor override', async () => {
    const record = vi.spyOn(service, 'record');

    await asUser('user-1', () =>
      service.created(subject(), { id: 'reg-1' }, { actorId: null }),
    );

    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: null, details: null }),
    );
  });
});
