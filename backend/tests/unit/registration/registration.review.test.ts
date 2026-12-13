import { describe, expect, it } from 'vitest';
import { REGISTRATION_REVIEW_REQUIRED } from '@inscriva/common/entities';
import { assertReviewConfirmed } from '#app/registration/registration.review';

const flagged = {
  status: 'PENDING' as const,
  displayedProofRecords: { swim: { context: [], title: 'May swim?' } },
};

const reviewRequired = expect.objectContaining({
  statusCode: 409,
  code: REGISTRATION_REVIEW_REQUIRED,
});

describe('assertReviewConfirmed', () => {
  it.each(['ACCEPTED', 'WAITLISTED'] as const)(
    'refuses to move a flagged registration to %s without confirmation',
    (status) => {
      expect(() =>
        assertReviewConfirmed(flagged, status, undefined),
      ).toThrowError(reviewRequired);
    },
  );

  it.each(['ACCEPTED', 'WAITLISTED'] as const)(
    'moves a flagged registration to %s once confirmed',
    (status) => {
      expect(() => assertReviewConfirmed(flagged, status, true)).not.toThrow();
    },
  );

  it('needs no confirmation once the registration left pending', () => {
    expect(() =>
      assertReviewConfirmed(
        { ...flagged, status: 'WAITLISTED' },
        'ACCEPTED',
        undefined,
      ),
    ).not.toThrow();
  });

  it('leaves edits without a decision and unflagged registrations alone', () => {
    expect(() =>
      assertReviewConfirmed(flagged, undefined, undefined),
    ).not.toThrow();
    expect(() =>
      assertReviewConfirmed(
        { ...flagged, displayedProofRecords: null },
        'ACCEPTED',
        undefined,
      ),
    ).not.toThrow();
  });
});
