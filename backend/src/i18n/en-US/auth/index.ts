export default {
  email: {
    confirmEmailChange: {
      subject: 'Confirm your new email address',
      preview: 'One click and your account uses this address.',
      text: {
        title: 'Confirm your new email address',
        information:
          'Confirm that {{email}} is yours. Your account switches to it once you do.',
        button: 'Confirm email address',
        accidental:
          'Didn’t ask for this? Just ignore this email. Nothing changes.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) this address was entered as the new address of an account.',
      },
    },

    emailChangeRequested: {
      subject: 'Your email address is being changed',
      preview: 'Someone asked to move your account to a new address.',
      text: {
        title: 'Your email address is being changed',
        information:
          'Your account asked to switch its email address to {{email}}. It switches once that address is confirmed. If this wasn’t you, undo it: we’ll keep this address, sign out every device and send you a link to choose a new password.',
        button: 'Undo the change',
        accidental: 'Was it you? Then there’s nothing to do.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) the email address of your account is being changed.',
      },
    },

    securityNotice: {
      button: 'Reset your password',
      accidental:
        'Wasn’t you? Reset your password right away, then check your security settings.',
      cause:
        '$t(email:footer.cause) the security settings of your account changed.',
      passwordChanged: {
        subject: 'Your password was changed',
        information:
          'The password of your account was changed. If this was you, there’s nothing to do.',
      },
      twoFactorEnabled: {
        subject: 'Two-factor authentication is on',
        information:
          'Two-factor authentication was turned on for your account. If this was you, there’s nothing to do.',
      },
      twoFactorDisabled: {
        subject: 'Two-factor authentication is off',
        information:
          'Two-factor authentication was turned off for your account. If this was you, there’s nothing to do.',
      },
      recoveryCodesRegenerated: {
        subject: 'New recovery codes were created',
        information:
          'New recovery codes were created for your account; the old ones no longer work. If this was you, there’s nothing to do.',
      },
      passkeyAdded: {
        subject: 'A passkey was added',
        information:
          'A passkey was added to your account. If this was you, there’s nothing to do.',
      },
      passkeyRemoved: {
        subject: 'A passkey was removed',
        information:
          'A passkey was removed from your account. If this was you, there’s nothing to do.',
      },
    },

    accountExists: {
      subject: 'You already have an account',
      preview: 'Someone tried to create an account with this address.',
      text: {
        title: 'You already have an account',
        information:
          'Someone tried to create a new account with this email address. You already have one: sign in, or reset your password if you forgot it.',
        button: 'Sign in',
        accidental: 'Wasn’t you? Just ignore this email. Nothing changed.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) someone tried to create an account with this address.',
      },
    },

    resetPassword: {
      subject: 'Reset your password',
      preview: 'Choose a new password to get back into your account.',
      text: {
        title: 'Reset your password',
        information:
          'Forgot your password? No worries. Choose a new one with the button below.',
        button: 'Choose a new password',
        accidental:
          'Didn’t request this? Just ignore this email. Your password stays the same.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) a new password was requested for your account.',
      },
    },

    verifyEmail: {
      subject: 'Confirm your email address',
      preview: 'One click and your account is ready.',
      text: {
        title: 'Confirm your email address',
        information:
          'One last step: confirm that this address is yours. You can sign in right after.',
        button: 'Confirm email address',
        accidental: 'Didn’t create an account? Just ignore this email.',
      },
      footer: {
        cause: '$t(email:footer.cause) you created an account.',
      },
    },
  },
};
