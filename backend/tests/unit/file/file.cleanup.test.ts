import { describe, expect, it, vi } from 'vitest';
import config from '#config/index';
import type { QueueManager } from '#core/queue/QueueManager';
import { FileService } from '#app/file/file.service';

function createService(stored: string[], rows: string[]) {
  const storage = {
    getFileNames: vi.fn(() => Promise.resolve([...stored])),
    removeFile: vi.fn(() => Promise.resolve()),
  };
  const findMany = vi.fn((args: { distinct?: string[] }) => {
    const files = rows.map((name) => ({ name, storageLocation: 'disk' }));
    return Promise.resolve(args.distinct ? files.slice(0, 1) : files);
  });

  const service = new FileService(config, {
    create: vi.fn(),
  } as unknown as QueueManager);
  Object.assign(service, {
    prisma: { file: { findMany } },
    storageRegistry: { getStorage: () => storage },
  });

  return { service, storage };
}

describe('FileService.deleteUnreferencedFiles', () => {
  it('deletes only the files without a row', async () => {
    const { service, storage } = createService(['used', 'unused'], ['used']);

    await expect(service.deleteUnreferencedFiles()).resolves.toEqual([
      { location: 'disk', count: 1 },
    ]);
    expect(storage.removeFile.mock.calls).toEqual([['unused']]);
  });

  it('keeps a file uploaded while it runs', async () => {
    const stored = ['used'];
    const rows = ['used'];
    const { service, storage } = createService(stored, rows);
    // The upload's row and file appear just before storage is listed
    storage.getFileNames.mockImplementationOnce(() => {
      rows.push('new');
      stored.push('new');
      return Promise.resolve([...stored]);
    });

    await service.deleteUnreferencedFiles();

    expect(storage.removeFile).not.toHaveBeenCalled();
  });

  it('leaves storage no row points at alone', async () => {
    const { service, storage } = createService(['unknown'], []);

    await expect(service.deleteUnreferencedFiles()).resolves.toEqual([]);
    expect(storage.removeFile).not.toHaveBeenCalled();
  });
});
