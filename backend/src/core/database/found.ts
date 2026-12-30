import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';

/** The row a write returned, or a 404: Prisma answers `null` for a missing one. */
export function found<T>(row: T | null): T {
  if (row === null) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Not found');
  }
  return row;
}
