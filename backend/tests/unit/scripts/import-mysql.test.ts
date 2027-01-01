import { defaultOptions } from 'mariadb';
import { describe, expect, it } from 'vitest';

const { sourceUrl, toParameter } =
  await import('../../../database/scripts/import-mysql.js');

const column = (typname: string) => ({ name: 'c', type: typname, typname });

describe('sourceUrl', () => {
  // The connector's own reading of the URL.
  const read = (raw: string) => defaultOptions(sourceUrl(raw));

  it('keeps the options of the URL', () => {
    expect(
      read(
        'mysql://u:p%40ss@db:3307/app?ssl=true&allowPublicKeyRetrieval=true',
      ),
    ).toMatchObject({
      host: 'db',
      port: 3307,
      user: 'u',
      password: 'p@ss',
      database: 'app',
      allowPublicKeyRetrieval: true,
      ssl: expect.anything() as unknown,
    });
  });

  it('always reads dates and JSON as text', () => {
    const text = { dateStrings: true, jsonStrings: true, autoJsonMap: false };

    expect(read('mariadb://u:p@db/app')).toMatchObject(text);
    expect(
      read('mysql://u:p@db/app?dateStrings=false&jsonStrings=false'),
    ).toMatchObject(text);
  });

  it('refuses a URL without a database or of another kind', () => {
    expect(() => sourceUrl('mysql://u:p@db:3306')).toThrow('name a database');
    expect(() => sourceUrl('postgres://u:p@db/app')).toThrow('mysql://');
  });
});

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
