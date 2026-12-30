import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { Prisma } from '#generated/prisma/client';
import type ApiError from '#core/router/ApiError';
import { errorConverter } from '#core/router/error.middleware';

const known = (code: string, errno?: string) =>
  new Prisma.PrismaClientKnownRequestError('Database detail', {
    code,
    clientVersion: 'test',
    meta: errno
      ? { driverAdapterError: { cause: { originalCode: errno } } }
      : undefined,
  });

function convert(error: unknown): ApiError {
  const next = vi.fn();
  void errorConverter(error, {} as Request, {} as Response, next);
  return next.mock.calls[0][0] as ApiError;
}

describe('errorConverter', () => {
  it.each(['P2000', 'P2002', 'P2003', 'P2025'])(
    'answers %s, which the request caused, with 400',
    (code) => {
      const error = convert(known(code));

      expect(error.statusCode).toBe(400);
      expect(error.isFault).toBe(false);
    },
  );

  it.each([
    ['P2024', undefined],
    ['P2028', undefined],
    ['P2034', undefined],
    ['P2039', '53300'],
    ['P2039', '55P03'],
    ['P2010', '40P01'],
  ])('answers the transient %s (%s) with 503 as a fault', (code, errno) => {
    const error = convert(known(code, errno));

    expect(error.statusCode).toBe(503);
    expect(error.isFault).toBe(true);
    expect(error.message).not.toContain('Database detail');
  });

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

  it.each(['P2010', 'P2021', 'P2022', 'P2039'])(
    'answers any other known error, such as %s, with 500',
    (code) => {
      const error = convert(known(code));

      expect(error.statusCode).toBe(500);
      expect(error.isFault).toBe(true);
    },
  );
});
