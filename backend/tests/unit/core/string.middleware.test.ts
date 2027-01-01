import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import normalizeRequest, {
  emptyStringsToNull,
  withStorableTexts,
} from '#core/router/string.middleware';

describe('withStorableTexts', () => {
  it('should remove NUL characters from texts and keys at any depth', () => {
    expect(
      withStorableTexts({ 'k\0': ['a\0', { b: '\0' }], n: 1, x: null }),
    ).toEqual({ k: ['a', { b: '' }], n: 1, x: null });
  });

  it('should replace half an emoji', () => {
    expect(withStorableTexts({ a: '👍'.slice(0, 1) })).toEqual({ a: '\uFFFD' });
  });

  it('should pass a missing body through', () => {
    expect(withStorableTexts(undefined)).toBeUndefined();
  });
});

describe('normalizeRequest', () => {
  const run = (originalUrl: string, body?: unknown) => {
    const req = { originalUrl, body } as Request;
    const next = vi.fn();
    normalizeRequest(req, {} as Response, next);
    expect(next).toHaveBeenCalledOnce();
    return req.body as unknown;
  };

  it('should turn a text of only NUL characters into null', () => {
    expect(run('/events', { a: '\0' })).toEqual({ a: null });
  });

  it('should refuse a NUL character in the URL', () => {
    expect(() => run('/events?name=%00')).toThrow(
      expect.objectContaining({ statusCode: 400 }),
    );
  });
});

describe('emptyStringsToNull', () => {
  it('should convert empty strings to null', () => {
    expect(emptyStringsToNull({ a: '', b: 'x', c: 0 })).toEqual({
      a: null,
      b: 'x',
      c: 0,
    });
  });

  it('should convert nested objects', () => {
    expect(emptyStringsToNull({ a: { b: '' } })).toEqual({ a: { b: null } });
  });

  it('should leave arrays untouched', () => {
    expect(emptyStringsToNull({ a: ['', 'x'] })).toEqual({ a: ['', 'x'] });
  });

  it('should pass non-objects through', () => {
    expect(emptyStringsToNull(undefined)).toBeUndefined();
    expect(emptyStringsToNull('')).toBe('');
  });
});
