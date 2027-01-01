import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { modelMock } from '../utils/orm-mock.js';

const featurePause = modelMock();

vi.mock('#core/database/orm.client', () => ({
  models: () => ({ FeaturePause: featurePause }),
}));

const { FeaturePauseService } =
  await import('#app/featurePause/feature-pause.service');

function row(feature: string) {
  return {
    feature,
    note: null,
    pausedAt: new Date('2026-12-20T10:00:00Z'),
    pausedByUserId: null,
    pausedBy: null,
  };
}

let service: InstanceType<typeof FeaturePauseService>;

beforeEach(() => {
  vi.clearAllMocks();
  service = new FeaturePauseService();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('FeaturePauseService.paused', () => {
  it('leaves out rows for features no longer pausable', async () => {
    featurePause.all.mockResolvedValue([row('signup'), row('removedFeature')]);

    const pauses = await service.paused();

    expect(pauses.map((pause) => pause.feature)).toEqual(['signup']);
  });
});

describe('FeaturePauseService.isPaused', () => {
  it('is true only for a feature with a row', async () => {
    featurePause.all.mockResolvedValue([row('signup')]);

    expect(await service.isPaused('signup')).toBe(true);
    expect(await service.isPaused('registrations')).toBe(false);
  });

  it('reads the table once while the cache is fresh', async () => {
    featurePause.all.mockResolvedValue([]);

    await service.isPaused('signup');
    await service.isPaused('organizations');

    expect(featurePause.all).toHaveBeenCalledTimes(1);
  });

  it('reads the table again once the cache expired', async () => {
    vi.useFakeTimers();
    featurePause.all.mockResolvedValue([]);

    await service.isPaused('signup');
    vi.advanceTimersByTime(10_001);
    await service.isPaused('signup');

    expect(featurePause.all).toHaveBeenCalledTimes(2);
  });
});

describe('FeaturePauseService.pause', () => {
  it('upserts with the actor and takes effect at once', async () => {
    featurePause.all.mockResolvedValueOnce([]);
    expect(await service.isPaused('signup')).toBe(false);

    featurePause.upsert.mockResolvedValue(row('signup'));
    await service.pause('signup', null, 'user-1');

    expect(featurePause.upsert).toHaveBeenCalledWith({
      create: { feature: 'signup', note: null, pausedByUserId: 'user-1' },
      update: { note: null },
    });

    featurePause.all.mockResolvedValueOnce([row('signup')]);
    expect(await service.isPaused('signup')).toBe(true);
  });

  it('does not cache a read that a pause overtook', async () => {
    // A read still waiting on the table while the feature gets paused.
    let finishRead!: (rows: unknown[]) => void;
    featurePause.all.mockReturnValueOnce(
      new Promise((resolve) => {
        finishRead = resolve;
      }),
    );
    const staleRead = service.isPaused('signup');

    featurePause.upsert.mockResolvedValue(row('signup'));
    await service.pause('signup', null, 'user-1');

    finishRead([]);
    expect(await staleRead).toBe(false);

    // The next check reads again rather than trusting the stale result.
    featurePause.all.mockResolvedValueOnce([row('signup')]);
    expect(await service.isPaused('signup')).toBe(true);
  });

  it('keeps who paused it when only the note changes', async () => {
    featurePause.upsert.mockResolvedValue(row('signup'));

    await service.pause('signup', { default: 'Back on Monday' }, 'user-2');

    const [args] = featurePause.upsert.mock.calls[0]!;
    expect(args.update).toEqual({ note: { default: 'Back on Monday' } });
  });
});

describe('FeaturePauseService.resume', () => {
  it('deletes the row and takes effect at once', async () => {
    featurePause.all.mockResolvedValueOnce([row('signup')]);
    expect(await service.isPaused('signup')).toBe(true);

    featurePause.deleteAndCount.mockResolvedValue(1);
    await service.resume('signup');

    expect(featurePause.where).toHaveBeenCalledWith({ feature: 'signup' });
    expect(featurePause.deleteAndCount).toHaveBeenCalledOnce();

    featurePause.all.mockResolvedValueOnce([]);
    expect(await service.isPaused('signup')).toBe(false);
  });
});
