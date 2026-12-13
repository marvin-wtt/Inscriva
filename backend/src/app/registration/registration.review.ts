import httpStatus from 'http-status';
import { REGISTRATION_REVIEW_REQUIRED } from '@inscriva/common/entities';
import type { Prisma, Registration } from '#generated/prisma/client.js';
import ApiError from '#core/router/ApiError';

/**
 * A registration flagged for review (its proof wording differed from what the
 * browser showed) only leaves `PENDING` with an explicit confirmation, so no
 * screen or bulk action can skip the review. Once decided, it is done.
 */
export function assertReviewConfirmed(
  before: Pick<Registration, 'status' | 'displayedProofRecords'>,
  status: Prisma.RegistrationUpdateInput['status'],
  confirmed: boolean | undefined,
): void {
  if (
    before.status === 'PENDING' &&
    status !== undefined &&
    status !== 'PENDING' &&
    before.displayedProofRecords !== null &&
    confirmed !== true
  ) {
    throw new ApiError(
      httpStatus.CONFLICT,
      'Deciding on this registration needs a confirmed review',
      { code: REGISTRATION_REVIEW_REQUIRED },
    );
  }
}
