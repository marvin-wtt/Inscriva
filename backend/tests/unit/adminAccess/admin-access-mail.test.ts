import { beforeAll, describe, expect, it } from 'vitest';
import i18n, { initI18n } from '#core/i18n/i18n.client';
import { PERMISSION_SCOPES } from '@inscriva/common/permissions';

// A missing key or an unresolved `$t(...)` nesting renders as raw text and
// nothing else notices.
describe('administrator access mail translations', () => {
  beforeAll(async () => {
    await initI18n();
  });

  const locales = ['en', 'de', 'fr', 'cs', 'pl'] as const;

  it.each(locales)('renders every scope in %s', (locale) => {
    for (const scope of PERMISSION_SCOPES) {
      const t = i18n.getFixedT(locale, 'adminAccess', `email.granted.${scope}`);

      for (const key of [
        'subject',
        'preview',
        'text.title',
        'text.information',
        'text.reasonLabel',
        'text.button',
        'footer.cause',
      ]) {
        const value = t(key, { name: 'Summer Camp', minutes: 60 });

        expect(value, `${locale} ${scope} is missing ${key}`).not.toBe(key);
        expect(value, `${locale} ${scope} ${key}`).not.toContain('$t(');
        expect(value, `${locale} ${scope} ${key}`).not.toContain('{{');
      }
    }
  });
});
