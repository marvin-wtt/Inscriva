import multer, { type Field } from 'multer';
import config from '#config/index';
import type { NextFunction, Request, Response } from 'express';
import { fileTypeFromFile } from 'file-type';
import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import {
  removeRequestFiles,
  requestFiles,
  tmpFileName,
} from '#core/storage/tmp-files';
import { emptyStringsToNull } from '#core/router/string.middleware';

type ParameterType = string | Field | readonly Field[] | null | undefined;

// Types that browsers may execute or interpret as active content
const BLOCKED_MIME_TYPES = new Set([
  'text/html',
  'application/xhtml+xml',
  'image/svg+xml',
  'application/javascript',
  'text/javascript',
  'application/x-httpd-php',
  'application/x-sh',
  'application/x-executable',
  'application/x-msdownload',
  'application/x-dosexec',
]);

const multiPart = (fields: ParameterType) => {
  // Chain upload with formatter
  return async (req: Request, res: Response, next: NextFunction) => {
    await upload(fields)(req, res, (err?: unknown) => {
      if (err) {
        next(err);
        return;
      }
      formatterMiddleware(req, res, next).catch(next);
    });
  };
};

const upload = (fields: ParameterType) => {
  const tmpDir = config.storage.tmpDir;

  const tmpStorage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, tmpDir);
    },
    filename: (_req, file, cb) => {
      cb(null, tmpFileName(file.originalname));
    },
  });

  // TODO Add file filter to check if the disk has enough space with a threshold before upload
  const upload = multer({
    storage: tmpStorage,
    // Browsers send the file name as UTF-8; multer would read it as Latin-1
    // and turn "ä" into "Ã¤".
    defParamCharset: 'utf8',
    limits: {
      fileSize: config.storage.maxFileSize,
    },
  });

  return resolveMulterMiddleware(upload, fields);
};

const resolveMulterMiddleware = (
  upload: multer.Multer,
  fields: ParameterType,
) => {
  if (fields === null) {
    return upload.none();
  }

  if (fields === undefined) {
    return upload.any();
  }

  if (typeof fields === 'string') {
    return upload.single(fields);
  }

  if (Array.isArray(fields)) {
    return upload.fields(fields);
  }

  // TODO Why do I need to cast here?
  const field = fields as Field;
  return upload.array(field.name, field.maxCount);
};

const formatterMiddleware = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  // Convert null prototypes to objects
  // TODO Why do I need to do this? This seems to be a bug but I cant find out why...
  req.body = emptyStringsToNull(removePrototype(req.body));

  for (const file of requestFiles(req)) {
    const detected = await fileTypeFromFile(file.path);
    // Fall back to application/octet-stream for types without magic bytes (e.g. plain text, CSV).
    // This is safe: browsers download rather than execute octet-stream responses.
    const mime = detected?.mime ?? 'application/octet-stream';

    if (BLOCKED_MIME_TYPES.has(mime)) {
      await removeRequestFiles(req);
      next(
        new ApiError(httpStatus.UNPROCESSABLE_ENTITY, 'File type not allowed'),
      );
      return;
    }

    file.mimetype = mime;
  }

  next();
};

const removePrototype = <T>(obj: T): T => {
  // TODO How to improve? Maybe use parser? Or should only a null object be used?
  return JSON.parse(JSON.stringify(obj)) as T;
};

export default multiPart;
