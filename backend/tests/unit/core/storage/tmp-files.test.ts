import path from 'node:path';
import type { Request } from 'express';
import fse from 'fs-extra';
import { isValid } from 'ulidx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '#config/index';
import {
  removeRequestFiles,
  requestFiles,
  tmpFileName,
} from '#core/storage/tmp-files';

const file = (filePath: string) => ({ path: filePath }) as Express.Multer.File;
const request = (props: Partial<Request>) => props as Request;

describe('tmpFileName', () => {
  it('should keep only the extension of the original name', () => {
    const [id, extension] = tmpFileName('my.photo.JPG').split('.');

    expect(isValid(id)).toBe(true);
    expect(extension).toBe('JPG');
  });

  it.each(['README', 'evil./../../etc', 'evil.a\\b', 'evil.'])(
    'should drop an unusable extension: %s',
    (name) => {
      expect(isValid(tmpFileName(name))).toBe(true);
    },
  );
});

describe('requestFiles', () => {
  const a = file('a');
  const b = file('b');

  it.each([
    ['a single file', { file: a }, [a]],
    ['a list', { files: [a, b] }, [a, b]],
    ['named fields', { files: { x: [a], y: [b] } }, [a, b]],
    ['no files', {}, []],
  ])('should read %s', (_, props, expected) => {
    expect(requestFiles(request(props))).toEqual(expected);
  });
});

describe('removeRequestFiles', () => {
  const dir = path.join(config.storage.tmpDir, 'tmp-files-test');
  const outside = path.resolve(config.storage.tmpDir, '..', 'tmp-files-test');

  beforeEach(async () => {
    await fse.outputFile(path.join(dir, 'a.txt'), 'a');
    await fse.outputFile(path.join(dir, 'b.txt'), 'b');
    await fse.outputFile(outside, 'keep');
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await fse.remove(dir);
    await fse.remove(outside);
  });

  it('should remove the files in the tmp dir and no others', async () => {
    const files = [
      file(path.join(dir, 'a.txt')),
      file(path.join(dir, 'b.txt')),
      file(outside),
    ];

    await removeRequestFiles(request({ files }));

    expect(await fse.readdir(dir)).toEqual([]);
    expect(await fse.pathExists(outside)).toBe(true);
  });

  it('should not reject when a file cannot be removed', async () => {
    vi.spyOn(fse, 'remove').mockImplementation(() =>
      Promise.reject(new Error('busy')),
    );

    await expect(
      removeRequestFiles(request({ file: file(path.join(dir, 'a.txt')) })),
    ).resolves.toBeUndefined();
  });
});
