import { describe, expect, it } from 'vitest';
import config from '#config/index';
import {
  isCommonPassword,
  isPasswordFromContext,
} from '#core/validation/password';

const context = { email: 'marlene.smith@example.com', name: 'Marlene Smith' };

describe('isPasswordFromContext', () => {
  it.each([
    ['the email local part', 'Marlene.Smith!2026'],
    ['a part of the name', 'smith-family-77'],
    ['the app name', `${config.appName}2026!`],
  ])('refuses a password containing %s', (_, password) => {
    expect(isPasswordFromContext(password, context)).toBe(true);
  });

  it('ignores case and separators', () => {
    expect(isPasswordFromContext('m-a-r-l-e-n-e', context)).toBe(true);
  });

  it('accepts an unrelated password', () => {
    expect(isPasswordFromContext('correct horse battery', context)).toBe(false);
  });

  it('ignores words too short to matter', () => {
    expect(
      isPasswordFromContext('the-ann-of-it', {
        name: 'Ann Li',
        email: 'li@x.io',
      }),
    ).toBe(false);
  });
});

describe('isCommonPassword', () => {
  it('refuses a listed password in any case', () => {
    expect(isCommonPassword('password1')).toBe(true);
    expect(isCommonPassword('PassWord1')).toBe(true);
  });

  it('accepts an unlisted password', () => {
    expect(isCommonPassword('correct horse battery staple')).toBe(false);
  });
});
