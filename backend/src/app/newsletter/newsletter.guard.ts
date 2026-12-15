import type { Request } from 'express';
import { NewsletterManagerService } from '#app/newsletterManager/newsletter-manager.service.js';
import type { ScopePermission } from '@inscriva/common/permissions';
import { resolve } from '#core/ioc/container';
import type { GuardFn } from '#core/guard';
import { scoped, type ScopeResolver } from '#core/permission/permission.guard';

export const newsletterScopeResolver: ScopeResolver<'newsletter'> = {
  model: 'newsletter',
  async resolve(newsletterId, userId) {
    return resolve(NewsletterManagerService).getManagerPermissions(
      newsletterId,
      userId,
    );
  },
};

export const newsletterManager = (
  permission: ScopePermission<'newsletter'>,
): GuardFn => scoped('newsletter', permission);

/**
 * An unverified organization may set a newsletter up but not send from it —
 * unvetted mail reaching third parties is what verification exists to hold
 * back. A state rule, not a permission, so it composes with `and`.
 */
export const newsletterOrganizationVerified = (req: Request): boolean => {
  return (
    req.modelOrFail('newsletter').organization.verificationStatus === 'VERIFIED'
  );
};

/**
 * Whether the public sign-up page takes visitors: switched on by its managers,
 * and, as every way of gaining subscribers, only once the organization is
 * verified. A state rule that never depends on who asks.
 */
export const newsletterPublicSignupOpen = (req: Request): boolean => {
  return (
    req.modelOrFail('newsletter').publicSignup &&
    newsletterOrganizationVerified(req)
  );
};
