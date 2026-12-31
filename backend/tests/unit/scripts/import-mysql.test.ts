import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../database/client.js', () => ({ default: {} }));

const { toParameter } =
  await import('../../../database/scripts/import-mysql.js');

const column = (typname: string) => ({ name: 'c', type: typname, typname });

describe('toParameter', () => {
  it('keeps every byte of binary data', () => {
    const key = Buffer.from([0x00, 0x5c, 0xff, 0xfe, 0x41]);

    expect(toParameter(key, column('bytea'))).toBe('\\x005cfffe41');
  });

  it('removes NUL characters from text', () => {
    expect(toParameter('a\0b', column('varchar'))).toBe('ab');
    expect(toParameter(Buffer.from('a\0b'), column('text'))).toBe('ab');
  });

  it('removes them from JSON, but keeps an escaped backslash', () => {
    const value = { a: '\0x\0\0y', b: '\\u0000', c: '\\\0' };

    const stored = toParameter(JSON.stringify(value), column('jsonb'));

    expect(JSON.parse(stored ?? '')).toEqual({
      a: 'xy',
      b: '\\u0000',
      c: '\\',
    });
  });
});
