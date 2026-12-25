import type { Request } from 'express';
import fse from 'fs-extra';
import config from '#config/index';
import logger from '#core/logger';
import { isPathInside } from '#core/storage/safe-path';
import { ulid } from '#utils/ulid';

/** The files multer parsed off the request, however the route named them. */
export function requestFiles(req: Request): Express.Multer.File[] {
  if (req.file) {
    return [req.file];
  }
  if (!req.files) {
    return [];
  }

  return Array.isArray(req.files) ? req.files : Object.values(req.files).flat();
}

/**
 * A fresh name for an upload. The ULID dates it, which the tmp cleanup relies
 * on; of the client's name only the extension is kept.
 */
export function tmpFileName(originalName: string): string {
  return ulid() + fileNameExtension(originalName);
}

export function fileNameExtension(fileName: string): string {
  if (!fileName.includes('.')) {
    return '';
  }

  const extension = fileName.split('.').pop() ?? '';

  // Reject extensions containing path separators or non-alphanumeric characters
  // to prevent path traversal via crafted filenames.
  if (!/^[a-zA-Z0-9]+$/.test(extension)) {
    return '';
  }

  return `.${extension}`;
}

/**
 * Removes the uploads of a refused request from the tmp dir. Never rejects:
 * the request already fails for its own reason, and the hourly tmp cleanup
 * takes what is left.
 */
export async function removeRequestFiles(req: Request): Promise<void> {
  await Promise.all(
    requestFiles(req).map(async ({ path }) => {
      if (!isPathInside(path, config.storage.tmpDir)) {
        logger.warn({ path }, 'Refusing to remove file outside tmpDir');
        return;
      }

      try {
        await fse.remove(path);
      } catch (err: unknown) {
        logger.warn({ err }, 'Failed to remove tmp file');
      }
    }),
  );
}
