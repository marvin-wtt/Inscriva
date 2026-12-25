import httpStatus from 'http-status';
import {
  REGISTRATION_FORM_CHANGED,
  type ProofWordings,
  type RegistrationDisplayed,
  type ProofRecords,
} from '@inscriva/common/entities';
import {
  proofWordings,
  differingProofPaths,
} from '@inscriva/common/domain/registration';
import ApiError from '#core/router/ApiError';
import logger from '#core/logger';

/** What the server computed for a submission, which is what is stored. */
export interface RegistrationQuote {
  formVersion: string;
  total: number;
  /** `{event.waitingList}` for the registrant's group, as the form resolves it. */
  waitingList: boolean | null;
  proof: ProofRecords;
}

/**
 * Compares what the form showed with what the server computed
 * (architecture/stale-forms.md). Nothing sent, nothing compared.
 *
 * - Another form version or price: refused, the person starts over. Nobody
 *   is bound to an amount they weren't shown.
 * - Another waiting list for the group: refused too, the form may have said
 *   something else. Sent only by forms that read it.
 * - Other proof wording: the browser's copy, for the registration to wait
 *   for review.
 *
 * A difference on the same version is a bug, so it is reported, without
 * texts: placeholders can put personal data into them.
 */
export function checkDisplayed(
  eventId: string,
  quote: RegistrationQuote,
  displayed: RegistrationDisplayed | undefined,
): ProofWordings | null {
  if (!displayed) {
    return null;
  }

  if (
    displayed.formVersion !== undefined &&
    displayed.formVersion !== quote.formVersion
  ) {
    throw formChangedError();
  }

  if (
    displayed.waitingList !== undefined &&
    displayed.waitingList !== quote.waitingList
  ) {
    throw formChangedError();
  }

  if (displayed.total !== undefined && displayed.total !== quote.total) {
    report(
      `Total differs on event ${eventId}, form ${quote.formVersion}: ` +
        `${String(displayed.total)} shown, ${String(quote.total)} computed`,
    );
    throw formChangedError();
  }

  if (displayed.proof === undefined) {
    return null;
  }

  const paths = differingProofPaths(
    proofWordings(quote.proof),
    displayed.proof,
  );
  if (paths.length === 0) {
    return null;
  }
  report(
    `Proof wording differs on event ${eventId}, form ${quote.formVersion}: ` +
      paths.join(', '),
  );

  return displayed.proof;
}

/** The person starts over with the current form. */
export function formChangedError(): ApiError {
  return new ApiError(
    httpStatus.CONFLICT,
    'The form changed while it was open',
    {
      code: REGISTRATION_FORM_CHANGED,
    },
  );
}

function report(message: string): void {
  logger.error({ err: new Error(message) }, 'Browser and server disagree');
}
