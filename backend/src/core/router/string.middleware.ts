import type { Request, Response, NextFunction } from 'express';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';

/** Removes NUL characters, which PostgreSQL stores neither in text nor in jsonb. */
export function withoutNulCharacters(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.replaceAll('\0', '');
  }
  if (Array.isArray(value)) {
    return value.map(withoutNulCharacters);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key.replaceAll('\0', ''),
        withoutNulCharacters(entry),
      ]),
    );
  }

  return value;
}

export function emptyStringsToNull(obj: unknown): unknown {
  if (!obj || typeof obj !== 'object') {
    return obj;
  }

  const transformed = { ...obj } as Record<string, unknown>;

  for (const key in transformed) {
    if (transformed[key] === '') {
      transformed[key] = null;
    } else if (
      typeof transformed[key] === 'object' &&
      !Array.isArray(transformed[key])
    ) {
      transformed[key] = emptyStringsToNull(transformed[key]);
    }
  }

  return transformed;
}

/** The conversions every parsed body goes through. */
export function normalizeBody(body: unknown): unknown {
  return emptyStringsToNull(withoutNulCharacters(body));
}

/**
 * Multipart bodies are parsed per route, after this runs — the multipart
 * middleware applies {@link normalizeBody} itself.
 */
function normalizeRequest(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  // No id, name or search holds one.
  if (req.originalUrl.includes('%00')) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid character in the URL');
  }

  req.body = normalizeBody(req.body);

  next();
}

export default normalizeRequest;
