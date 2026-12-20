import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';

const isPaused = vi.fn();

vi.mock('#core/ioc/container', () => ({
  resolve: () => ({ isPaused }),
}));

const { refuseUploadsWhilePaused } =
  await import('#app/featurePause/feature-pause.middleware');

// The middleware settles by calling `next`, not by returning a promise.
function run(req: Partial<Request>): Promise<unknown> {
  return new Promise((done) => {
    const next: NextFunction = (err?: unknown) => done(err);
    refuseUploadsWhilePaused(req as Request, {} as Response, next);
  });
}

const file = { path: '/tmp/a.pdf' } as Express.Multer.File;

beforeEach(() => {
  isPaused.mockReset();
});

describe('refuseUploadsWhilePaused', () => {
  it('lets a request without files through, even while uploads are paused', async () => {
    isPaused.mockResolvedValue(true);

    expect(await run({ files: [] })).toBeUndefined();
    expect(isPaused).not.toHaveBeenCalled();
  });

  it('refuses a request with files while uploads are paused', async () => {
    isPaused.mockResolvedValue(true);

    const error = await run({ files: [file] });

    expect(error).toMatchObject({ statusCode: 503, code: 'FEATURE_PAUSED' });
    expect(isPaused).toHaveBeenCalledWith('uploads');
  });

  it('lets files through while uploads run', async () => {
    isPaused.mockResolvedValue(false);

    expect(await run({ files: { attachments: [file] } })).toBeUndefined();
  });
});
