export default {
  email: {
    confirmEmailChange: {
      subject: 'Confirm your new email address',
      preview: 'Confirm your new address to start using it.',
      text: {
        title: 'Confirm your new email address',
        information:
          'You asked to change the email address of your account to {{email}}. Please confirm it so your account can switch to this address.',
        button: 'Confirm email address',
        accidental:
          'Didn’t ask for this? Just ignore this email. Nothing changes.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) this address was entered as the new address of an account.',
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
      emailChanged: {
        subject: 'Your email address was changed',
        information:
          'The email address of your account was changed to {{email}}, so emails no longer come here. If this was you, there’s nothing to do.',
        button: 'Sign in',
        accidental:
          'Wasn’t you? Contact an administrator right away: a password reset would now go to the new address.',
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
      preview: 'Confirm your address to finish setting up your account.',
      text: {
        title: 'Confirm your email address',
        information:
          'Thanks for creating an account. Please confirm your email address to finish setting it up. You can sign in right after.',
        button: 'Confirm email address',
        accidental: 'Didn’t create an account? Just ignore this email.',
      },
      footer: {
        cause: '$t(email:footer.cause) you created an account.',
      },
    },
  },
};
