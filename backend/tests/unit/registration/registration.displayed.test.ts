import { describe, expect, it, vi } from 'vitest';
import { REGISTRATION_FORM_CHANGED } from '@inscriva/common/entities';
import { proofWordings } from '@inscriva/common/domain/registration';
import logger from '#core/logger';
import {
  checkDisplayed,
  type RegistrationQuote,
} from '#app/registration/registration.displayed';

const quote: RegistrationQuote = {
  formVersion: 'a'.repeat(64),
  total: 20000,
  waitingList: false,
  proof: {
    swim: { context: [], title: 'May Anna swim?', answer: [{ value: 'Yes' }] },
  },
};

const shown = () => ({
  formVersion: quote.formVersion,
  total: quote.total,
  proof: proofWordings(quote.proof),
});

const check = (displayed: Parameters<typeof checkDisplayed>[2]) =>
  checkDisplayed('event-1', quote, displayed);

const changed = { statusCode: 409, code: REGISTRATION_FORM_CHANGED };

describe('checkDisplayed', () => {
  it('accepts what the server computes', () => {
    expect(check(shown())).toBeNull();
  });

  it('compares nothing that was not sent', () => {
    expect(check(undefined)).toBeNull();
    expect(check({})).toBeNull();
  });

  it('refuses another form version', () => {
    expect(() =>
      check({ ...shown(), formVersion: 'b'.repeat(64) }),
    ).toThrowError(expect.objectContaining(changed));
  });

  it('refuses another waiting list for the group', () => {
    expect(() => check({ ...shown(), waitingList: true })).toThrowError(
      expect.objectContaining(changed),
    );
  });

  it('refuses and reports another price on the same version', () => {
    const error = vi.spyOn(logger, 'error').mockImplementation(() => {});

    expect(() => check({ ...shown(), total: 15000 })).toThrowError(
      expect.objectContaining(changed),
    );
    expect(error).toHaveBeenCalledOnce();
  });

  it('returns the browser wording that differs, and reports it without texts', () => {
    const error = vi.spyOn(logger, 'error').mockImplementation(() => {});
    const proof = { swim: { context: [], title: 'May Ben swim?' } };

    expect(check({ ...shown(), proof })).toEqual(proof);
    expect(JSON.stringify(error.mock.calls)).not.toContain('Anna');
    expect(JSON.stringify(error.mock.calls)).not.toContain('Ben');
  });
});
