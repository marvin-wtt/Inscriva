import type { PermissionScope } from '@inscriva/common/permissions';
import {
  ADMIN_ACCESS_GRANT_MINUTES,
  type Translatable,
} from '@inscriva/common/entities';
import { translate } from '@inscriva/common/utils';
import type { User } from '#generated/prisma/client.js';
import { MailBase } from '#core/mail/mail.base';
import { generateWebUrl } from '#utils/url';
import type {
  AdminAccessGrantedProps,
  LocalContext,
} from '#views/emails/types';

export interface AdminAccessGrantedPayload {
  recipient: Pick<User, 'name' | 'email' | 'locale'>;
  scope: PermissionScope;
  scopeId: string;
  subjectName: Translatable;
  reason: string;
}

/**
 * Tells the people responsible for an event, newsletter or organization that
 * an administrator opened it. The administrator stays unnamed.
 */
export class AdminAccessGrantedMessage extends MailBase<AdminAccessGrantedPayload> {
  static readonly type = 'admin-access:granted';

  protected to() {
    return {
      name: this.payload.recipient.name,
      address: this.payload.recipient.email,
    };
  }

  protected locale(): string | undefined {
    return this.payload.recipient.locale;
  }

  protected getTranslationOptions() {
    return {
      namespace: 'adminAccess',
      keyPrefix: `email.granted.${this.payload.scope}`,
    };
  }

  private vars() {
    return {
      name: translate(this.payload.subjectName, this.getLocale()) ?? '',
      minutes: ADMIN_ACCESS_GRANT_MINUTES,
    };
  }

  protected subject(): string {
    return this.getT()('subject', this.vars());
  }

  protected content() {
    const t = this.getT();
    const vars = this.vars();

    return {
      template: 'admin-access-granted',
      context: {
        preview: t('preview', vars),
        title: t('text.title', vars),
        information: t('text.information', vars),
        accessReasonLabel: t('text.reasonLabel'),
        accessReason: this.payload.reason,
        button: t('text.button'),
        reason: t('footer.cause'),
        url: this.url(),
      } satisfies LocalContext<AdminAccessGrantedProps>,
    };
  }

  // Events link to the audit log, where the grant sits beside the changes
  // made during it; the others have no audit log yet.
  private url(): string {
    const { scope, scopeId } = this.payload;
    switch (scope) {
      case 'event':
        return generateWebUrl('management.event.settings.audit', {
          eventId: scopeId,
        });
      case 'newsletter':
        return generateWebUrl('management.newsletter', {
          newsletterId: scopeId,
        });
      case 'organization':
        return generateWebUrl('management.organization', {
          organizationId: scopeId,
        });
    }
  }
}
