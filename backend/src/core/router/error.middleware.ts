import type { ErrorRequestHandler } from 'express';
import httpStatus from 'http-status';
import config from '#config/index';
import logger from '#core/logger';
import ApiError from '#core/router/ApiError';
import {
  isOrmError,
  isRejectedByData,
  isTransientDatabaseError,
  sqlState,
} from '#core/database/errors';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const statusToString = (statusCode: number): string => {
  if (!(statusCode in httpStatus)) {
    return '';
  }

  return httpStatus[statusCode as keyof typeof httpStatus] as string;
};

const getCode = (err: unknown): string | undefined =>
  isObject(err) && typeof err.code === 'string' ? err.code : undefined;

const toApiError = (err: unknown): ApiError => {
  if (err instanceof ApiError) {
    return err;
  }

  // Before the internal errors, so the client learns that a retry can help.
  if (isTransientDatabaseError(err)) {
    return new ApiError(
      httpStatus.SERVICE_UNAVAILABLE,
      statusToString(httpStatus.SERVICE_UNAVAILABLE),
      { cause: err },
    );
  }

  // A client error, without exposing the raw database message.
  if (isRejectedByData(err)) {
    // A mistake in our own SQL can look the same. Without the message, which
    // may quote a registrant's data.
    logger.warn(
      { sqlState: sqlState(err) },
      'The database rejected the data of a request',
    );
    return new ApiError(
      httpStatus.BAD_REQUEST,
      statusToString(httpStatus.BAD_REQUEST),
      { cause: err },
    );
  }

  // Any other is a bug or a fault of the infrastructure, whose details must not
  // leak to the client either.
  if (isOrmError(err)) {
    return new ApiError(
      httpStatus.INTERNAL_SERVER_ERROR,
      statusToString(httpStatus.INTERNAL_SERVER_ERROR),
      { cause: err },
    );
  }

  if (!isObject(err)) {
    const message =
      typeof err === 'string'
        ? err
        : statusToString(httpStatus.INTERNAL_SERVER_ERROR);

    return new ApiError(httpStatus.INTERNAL_SERVER_ERROR, message, {
      cause: err,
    });
  }

  // Express/Node conventionally use `status` (e.g. the router's malformed-URI
  // `URIError`, body-parser's JSON `SyntaxError`); some libraries use
  // `statusCode` instead. Accept either.
  const statusCode =
    typeof err.statusCode === 'number'
      ? err.statusCode
      : typeof err.status === 'number'
        ? err.status
        : httpStatus.INTERNAL_SERVER_ERROR;
  // Never leave the message empty: the log line's message is the error's own.
  const message =
    typeof err.message === 'string' && err.message !== ''
      ? err.message
      : statusToString(statusCode);

  return new ApiError(statusCode, message, {
    cause: err,
    code: getCode(err),
  });
};

export const errorConverter: ErrorRequestHandler = (err, _req, _res, next) => {
  next(toApiError(err));
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (!(err instanceof ApiError)) {
    res.sendStatus(httpStatus.INTERNAL_SERVER_ERROR);
    return;
  }

  const { statusCode } = err;
  // A fault's message describes an internal failure and must not reach the
  // client. The status code itself is safe to keep.
  const masked = err.isFault && config.env === 'production';
  const message = masked ? statusToString(statusCode) : err.message;
  // `toApiError` copies `code` off whatever was thrown, so a fault's code names
  // the internal cause (`ECONNREFUSED`, a driver code) just as its message
  // does — mask it on the same terms, or the masking is undone by it.
  const errorCode = masked ? undefined : err.code;

  res.locals.errorMessage = err.message;

  const response = {
    code: statusCode,
    message,
    ...(errorCode !== undefined && { errorCode }),
    ...(config.env === 'development' && { stack: err.stack }),
  };

  if (err.isFault) {
    logger.error(err);
  } else if (statusCode >= 500 || config.env === 'development') {
    logger.warn(err);
  }

  res.status(statusCode).send(response);
};
