import { beforeAll, describe, expect, it } from 'vitest';
import type { Event } from '#generated/prisma/client.js';
import type { Registration } from '#app/registration/registration.types';
import i18n, { initI18n } from '#core/i18n/i18n.client';
import { RegistrationNotifyMessage } from '#app/registration/messages/notify.mail';

const LOCALES = ['en-US', 'de-DE', 'fr-FR', 'pl-PL', 'cs-CZ'];
const CASES = [
  ['ACCEPTED', null],
  ['WAITLISTED', null],
  ['PENDING', null],
  // Flagged for review: the browser showed other proof wording.
  ['PENDING', { swim: { context: [], title: 'May swim?' } }],
] as const;

describe('RegistrationNotifyMessage', () => {
  beforeAll(async () => {
    await initI18n();
  });

  // A missing text would fall back to English, or to the raw key.
  it('has its own texts for each case', () => {
    const prefixes = CASES.map(keyPrefixOf);

    expect(new Set(prefixes).size).toBe(CASES.length);
  });

  it.each(CASES)('has texts for %s in every locale', (status, flagged) => {
    const keyPrefix = keyPrefixOf([status, flagged] as (typeof CASES)[number]);

    for (const locale of LOCALES) {
      for (const key of ['subject', 'preview', 'text.title', 'text.button']) {
        expect(
          i18n.getResource(locale, 'registration', `${keyPrefix}.${key}`),
          `${locale}: ${keyPrefix}.${key}`,
        ).toEqual(expect.any(String));
      }
    }
  });
});

function keyPrefixOf([status, displayedProofRecords]: (typeof CASES)[number]) {
  const message = new RegistrationNotifyMessage({
    event: {} as Event,
    registration: { status, displayedProofRecords } as Registration,
  });

  return message['getTranslationOptions']().keyPrefix;
}
