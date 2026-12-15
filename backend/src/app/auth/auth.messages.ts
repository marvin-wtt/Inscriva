import type { User } from '#generated/prisma/client';
import { MailBase } from '#core/mail/mail.base';
import type { Content } from '#core/mail/mail.types';
import { generateWebUrl } from '#utils/url';
import { resolveActionCardText } from '#core/mail/actionCardText';
import type {
  ActionCardProps,
  VerifyEmailProps,
  ResetPasswordProps,
  LocalContext,
} from '#views/emails/types';

abstract class UserMessage<T extends { user: User }> extends MailBase<T> {
  protected to() {
    return {
      name: this.payload.user.name,
      address: this.payload.user.email,
    };
  }

  protected locale(): string {
    return this.payload.user.locale;
  }
}

export class VerifyEmailMessage extends UserMessage<{
  user: User;
  token: string;
}> {
  static readonly type = 'auth:verify-email';

  protected getTranslationOptions() {
    return {
      namespace: 'auth',
      keyPrefix: 'email.verifyEmail',
    };
  }

  protected subject() {
    const t = this.getT();

    return t('subject');
  }

  protected content(): Content {
    const t = this.getT();
    const url = generateWebUrl(
      'login',
      {},
      {
        email: this.payload.user.email,
        token: this.payload.token,
      },
    );

    return {
      template: 'verify-email',
      context: {
        ...resolveActionCardText(t),
        accidental: t('text.accidental'),
        url,
      } satisfies LocalContext<VerifyEmailProps>,
    };
  }
}

export class ResetPasswordMessage extends UserMessage<{
  user: User;
  token: string;
}> {
  static readonly type = 'auth:reset-password';

  protected getTranslationOptions() {
    return {
      namespace: 'auth',
      keyPrefix: 'email.resetPassword',
    };
  }

  protected subject() {
    const t = this.getT();

    return t('subject');
  }

  protected content(): Content {
    const t = this.getT();
    const url = generateWebUrl(
      'reset-password',
      {},
      {
        email: this.payload.user.email,
        token: this.payload.token,
      },
    );

    return {
      template: 'reset-password',
      context: {
        ...resolveActionCardText(t),
        accidental: t('text.accidental'),
        url,
      } satisfies LocalContext<ResetPasswordProps>,
    };
  }
}

// Sent instead of an error when someone registers with a taken address, so
// the form never tells who has an account.
export class AccountExistsMessage extends UserMessage<{ user: User }> {
  static readonly type = 'auth:account-exists';

  protected getTranslationOptions() {
    return {
      namespace: 'auth',
      keyPrefix: 'email.accountExists',
    };
  }

  protected subject() {
    const t = this.getT();

    return t('subject');
  }

  protected content(): Content {
    const t = this.getT();
    const url = generateWebUrl('login', {}, { email: this.payload.user.email });

    return {
      template: 'action-card',
      context: {
        ...resolveActionCardText(t),
        accidental: t('text.accidental'),
        url,
      } satisfies LocalContext<ActionCardProps>,
    };
  }
}

// Sent to the new address; the change applies once it is confirmed
export class ConfirmEmailChangeMessage extends MailBase<{
  user: User;
  email: string;
  token: string;
}> {
  static readonly type = 'auth:confirm-email-change';

  protected to() {
    return { name: this.payload.user.name, address: this.payload.email };
  }

  protected locale(): string {
    return this.payload.user.locale;
  }

  protected getTranslationOptions() {
    return { namespace: 'auth', keyPrefix: 'email.confirmEmailChange' };
  }

  protected subject() {
    return this.getT()('subject');
  }

  protected content(): Content {
    const t = this.getT();
    const url = generateWebUrl(
      'email-change.confirm',
      {},
      { token: this.payload.token },
    );

    return {
      template: 'action-card',
      context: {
        ...resolveActionCardText(t, { email: this.payload.email }),
        accidental: t('text.accidental'),
        url,
      } satisfies LocalContext<ActionCardProps>,
    };
  }
}

// Sent to the old address, with a link that undoes the change
export class EmailChangeRequestedMessage extends UserMessage<{
  user: User;
  email: string;
  token: string;
}> {
  static readonly type = 'auth:email-change-requested';

  protected getTranslationOptions() {
    return { namespace: 'auth', keyPrefix: 'email.emailChangeRequested' };
  }

  protected subject() {
    return this.getT()('subject');
  }

  protected content(): Content {
    const t = this.getT();
    const url = generateWebUrl(
      'email-change.revert',
      {},
      { token: this.payload.token },
    );

    return {
      template: 'action-card',
      context: {
        ...resolveActionCardText(t, { email: this.payload.email }),
        accidental: t('text.accidental'),
        url,
      } satisfies LocalContext<ActionCardProps>,
    };
  }
}

export type SecurityNotice =
  | 'passwordChanged'
  | 'twoFactorEnabled'
  | 'twoFactorDisabled'
  | 'recoveryCodesRegenerated'
  | 'passkeyAdded'
  | 'passkeyRemoved';

// Always sent, so a takeover doesn't go unnoticed
export class SecurityNoticeMessage extends UserMessage<{
  user: User;
  notice: SecurityNotice;
}> {
  static readonly type = 'auth:security-notice';

  protected getTranslationOptions() {
    return { namespace: 'auth', keyPrefix: 'email.securityNotice' };
  }

  protected subject() {
    return this.getT()(`${this.payload.notice}.subject`);
  }

  protected content(): Content {
    const t = this.getT();
    const { notice } = this.payload;

    return {
      template: 'action-card',
      context: {
        preview: t(`${notice}.information`),
        title: t(`${notice}.subject`),
        information: t(`${notice}.information`),
        button: t('button'),
        accidental: t('accidental'),
        reason: t('cause'),
        url: generateWebUrl('forgot-password', {}),
      } satisfies LocalContext<ActionCardProps>,
    };
  }
}
