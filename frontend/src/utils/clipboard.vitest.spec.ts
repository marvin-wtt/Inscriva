import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyToClipboard } from 'quasar';
import { copyPending } from '@/utils/clipboard';

vi.mock('quasar', () => ({ copyToClipboard: vi.fn(() => Promise.resolve()) }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(copyToClipboard).mockClear();
});

describe('copyPending', () => {
  it('starts writing before the text is there', async () => {
    const write = vi.fn(async ([item]: { data: Promise<Blob> }[]) => {
      await item?.data;
    });
    vi.stubGlobal('navigator', { clipboard: { write } });
    vi.stubGlobal(
      'ClipboardItem',
      class {
        data: Promise<Blob>;
        constructor(items: Record<string, Promise<Blob>>) {
          this.data = items['text/plain'] as Promise<Blob>;
        }
      },
    );
    let resolve: (text: string) => void = () => undefined;
    const copied = copyPending(
      new Promise<string>((done) => {
        resolve = done;
      }),
    );
    expect(write).toHaveBeenCalledOnce();

    resolve('link');
    await expect(copied).resolves.toBeUndefined();
    await expect(
      copyPending(Promise.reject(new Error('no link'))),
    ).rejects.toThrow('no link');
  });

  it('falls back where the clipboard takes no pending text', async () => {
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('ClipboardItem', undefined);

    await copyPending(Promise.resolve('link'));
    expect(copyToClipboard).toHaveBeenCalledExactlyOnceWith('link');
  });
});
