import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '#generated/prisma/client';
import { FeaturePauseService } from '#app/featurePause/feature-pause.service';

const prismaMock = {
  featurePause: {
    findMany: vi.fn(),
    upsert: vi.fn(),
    deleteMany: vi.fn(),
  },
};

function row(feature: string) {
  return {
    feature,
    note: null,
    pausedAt: new Date('2026-12-20T10:00:00Z'),
    pausedByUserId: null,
    pausedBy: null,
  };
}

let service: FeaturePauseService;

beforeEach(() => {
  vi.clearAllMocks();
  service = new FeaturePauseService(prismaMock as never);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('FeaturePauseService.paused', () => {
  it('leaves out rows for features no longer pausable', async () => {
    prismaMock.featurePause.findMany.mockResolvedValue([
      row('signup'),
      row('removedFeature'),
    ]);

    const pauses = await service.paused();

    expect(pauses.map((pause) => pause.feature)).toEqual(['signup']);
  });
});

describe('FeaturePauseService.isPaused', () => {
  it('is true only for a feature with a row', async () => {
    prismaMock.featurePause.findMany.mockResolvedValue([row('signup')]);

    expect(await service.isPaused('signup')).toBe(true);
    expect(await service.isPaused('registrations')).toBe(false);
  });

  it('reads the table once while the cache is fresh', async () => {
    prismaMock.featurePause.findMany.mockResolvedValue([]);

    await service.isPaused('signup');
    await service.isPaused('organizations');

    expect(prismaMock.featurePause.findMany).toHaveBeenCalledTimes(1);
  });

  it('reads the table again once the cache expired', async () => {
    vi.useFakeTimers();
    prismaMock.featurePause.findMany.mockResolvedValue([]);

    await service.isPaused('signup');
    vi.advanceTimersByTime(10_001);
    await service.isPaused('signup');

    expect(prismaMock.featurePause.findMany).toHaveBeenCalledTimes(2);
  });
});

describe('FeaturePauseService.pause', () => {
  it('upserts with the actor and takes effect at once', async () => {
    prismaMock.featurePause.findMany.mockResolvedValueOnce([]);
    expect(await service.isPaused('signup')).toBe(false);

    prismaMock.featurePause.upsert.mockResolvedValue(row('signup'));
    await service.pause('signup', null, 'user-1');

    expect(prismaMock.featurePause.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { feature: 'signup' },
        create: {
          feature: 'signup',
          note: Prisma.JsonNull,
          pausedByUserId: 'user-1',
        },
        update: { note: Prisma.JsonNull },
      }),
    );

    prismaMock.featurePause.findMany.mockResolvedValueOnce([row('signup')]);
    expect(await service.isPaused('signup')).toBe(true);
  });

  it('does not cache a read that a pause overtook', async () => {
    // A read still waiting on the table while the feature gets paused.
    let finishRead!: (rows: unknown[]) => void;
    prismaMock.featurePause.findMany.mockReturnValueOnce(
      new Promise((resolve) => {
        finishRead = resolve;
      }),
    );
    const staleRead = service.isPaused('signup');

    prismaMock.featurePause.upsert.mockResolvedValue(row('signup'));
    await service.pause('signup', null, 'user-1');

    finishRead([]);
    expect(await staleRead).toBe(false);

    // The next check reads again rather than trusting the stale result.
    prismaMock.featurePause.findMany.mockResolvedValueOnce([row('signup')]);
    expect(await service.isPaused('signup')).toBe(true);
  });

  it('keeps who paused it when only the note changes', async () => {
    prismaMock.featurePause.upsert.mockResolvedValue(row('signup'));

    await service.pause('signup', { default: 'Back on Monday' }, 'user-2');

    const [args] = prismaMock.featurePause.upsert.mock.calls[0]!;
    expect(args.update).toEqual({ note: { default: 'Back on Monday' } });
  });
});

describe('FeaturePauseService.resume', () => {
  it('deletes the row and takes effect at once', async () => {
    prismaMock.featurePause.findMany.mockResolvedValueOnce([row('signup')]);
    expect(await service.isPaused('signup')).toBe(true);

    prismaMock.featurePause.deleteMany.mockResolvedValue({ count: 1 });
    await service.resume('signup');

    expect(prismaMock.featurePause.deleteMany).toHaveBeenCalledWith({
      where: { feature: 'signup' },
    });

    prismaMock.featurePause.findMany.mockResolvedValueOnce([]);
    expect(await service.isPaused('signup')).toBe(false);
  });
});
