import httpStatus from 'http-status';
import { REGISTRATION_CONSENT_MISSING } from '@inscriva/common/entities';
import { consentBasedCategories } from '@inscriva/common/form';
import type { ComposedPrivacyNotice } from '@inscriva/common/privacy';
import ApiError from '#core/router/ApiError';
import type { RegistrationForm } from './registration.form.js';

/**
 * Refuses answers to sensitive questions given without the consent they rest
 * on (Art. 9(1)): processing them would have no basis. Checked on the data as
 * submitted, so a hidden question cannot slip an answer through.
 */
export function assertConsentsGiven(
  form: RegistrationForm,
  notice: ComposedPrivacyNotice | null,
): void {
  const missing = form.unconsentedQuestions(consentBasedCategories(notice));

  if (missing.length > 0) {
    throw new ApiError(
      httpStatus.UNPROCESSABLE_ENTITY,
      `Answered without the consent it needs: ${missing.join(', ')}`,
      { code: REGISTRATION_CONSENT_MISSING },
    );
  }
}
