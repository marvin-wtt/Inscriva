import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import type ApiError from '#core/router/ApiError';
import { errorConverter } from '#core/router/error.middleware';

const databaseError = (sqlState: string) =>
  Object.assign(new Error('Database detail'), { sqlState });

function convert(error: unknown): ApiError {
  const next = vi.fn();
  void errorConverter(error, {} as Request, {} as Response, next);
  return next.mock.calls[0][0] as ApiError;
}

describe('errorConverter', () => {
  it.each(['22001', '23502', '23503', '23505'])(
    'answers %s, which the request caused, with 400',
    (code) => {
      const error = convert(databaseError(code));

      expect(error.statusCode).toBe(400);
      expect(error.isFault).toBe(false);
    },
  );

  it.each(['40001', '40P01', '53300', '55P03', '57P01'])(
    'answers the transient %s with 503 as a fault',
    (code) => {
      const error = convert(databaseError(code));

      expect(error.statusCode).toBe(503);
      expect(error.isFault).toBe(true);
      expect(error.message).not.toContain('Database detail');
    },
  );

  it('answers a busy connection pool with 503 as a fault', () => {
    const error = convert(new Error('timeout exceeded when trying to connect'));

    expect(error.statusCode).toBe(503);
    expect(error.isFault).toBe(true);
  });

  it.each([
    ['a refused connection', { kind: 'sql_connection', sqlState: undefined }],
    ['a transaction timeout', { code: 'RUNTIME.TRANSACTION_TIMEOUT' }],
  ])('answers %s with 503, also when wrapped', (_name, fields) => {
    const cause = Object.assign(new Error('Database detail'), fields);

    expect(convert(cause).statusCode).toBe(503);
    expect(convert(new Error('Outer', { cause })).statusCode).toBe(503);
  });

  it.each([
    databaseError('42P01'),
    Object.assign(new Error('Database detail'), { code: 'ORM.INVALID' }),
  ])('answers any other database error with 500', (cause) => {
    const error = convert(cause);

    expect(error.statusCode).toBe(500);
    expect(error.isFault).toBe(true);
  });
});
