export default {
  email: {
    confirmEmailChange: {
      subject: 'Confirme ta nouvelle adresse e-mail',
      preview: 'Un clic et ton compte utilise cette adresse.',
      text: {
        title: 'Confirme ta nouvelle adresse e-mail',
        information:
          'Confirme que {{email}} t’appartient. Ton compte passera à cette adresse ensuite.',
        button: 'Confirmer l’adresse e-mail',
        accidental:
          'Tu n’as rien demandé ? Ignore simplement cet e-mail. Rien ne change.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) cette adresse a été saisie comme nouvelle adresse d’un compte.',
      },
    },

    emailChangeRequested: {
      subject: 'Ton adresse e-mail va changer',
      preview:
        'Quelqu’un a demandé à passer ton compte à une nouvelle adresse.',
      text: {
        title: 'Ton adresse e-mail va changer',
        information:
          'Ton compte a demandé à passer à l’adresse {{email}}. Le changement s’applique dès que cette adresse est confirmée. Si ce n’était pas toi, annule-le : on garde cette adresse, on déconnecte tous les appareils et on t’envoie un lien pour choisir un nouveau mot de passe.',
        button: 'Annuler le changement',
        accidental: 'C’était toi ? Alors il n’y a rien à faire.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) l’adresse e-mail de ton compte est en train de changer.',
      },
    },

    securityNotice: {
      button: 'Réinitialiser le mot de passe',
      accidental:
        'Ce n’était pas toi ? Réinitialise ton mot de passe tout de suite, puis vérifie tes paramètres de sécurité.',
      cause:
        '$t(email:footer.cause) les paramètres de sécurité de ton compte ont changé.',
      passwordChanged: {
        subject: 'Ton mot de passe a été modifié',
        information:
          'Le mot de passe de ton compte a été modifié. Si c’était toi, il n’y a rien à faire.',
      },
      twoFactorEnabled: {
        subject: 'L’authentification à deux facteurs est activée',
        information:
          'L’authentification à deux facteurs a été activée pour ton compte. Si c’était toi, il n’y a rien à faire.',
      },
      twoFactorDisabled: {
        subject: 'L’authentification à deux facteurs est désactivée',
        information:
          'L’authentification à deux facteurs a été désactivée pour ton compte. Si c’était toi, il n’y a rien à faire.',
      },
      recoveryCodesRegenerated: {
        subject: 'De nouveaux codes de récupération ont été créés',
        information:
          'De nouveaux codes de récupération ont été créés pour ton compte ; les anciens ne fonctionnent plus. Si c’était toi, il n’y a rien à faire.',
      },
      passkeyAdded: {
        subject: 'Une clé d’accès a été ajoutée',
        information:
          'Une clé d’accès a été ajoutée à ton compte. Si c’était toi, il n’y a rien à faire.',
      },
      passkeyRemoved: {
        subject: 'Une clé d’accès a été supprimée',
        information:
          'Une clé d’accès a été supprimée de ton compte. Si c’était toi, il n’y a rien à faire.',
      },
    },

    accountExists: {
      subject: 'Tu as déjà un compte',
      preview: 'Quelqu’un a essayé de créer un compte avec cette adresse.',
      text: {
        title: 'Tu as déjà un compte',
        information:
          'Quelqu’un a essayé de créer un nouveau compte avec cette adresse e-mail. Tu en as déjà un : connecte-toi, ou réinitialise ton mot de passe si tu l’as oublié.',
        button: 'Se connecter',
        accidental:
          'Ce n’était pas toi ? Ignore simplement cet e-mail. Rien n’a changé.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) quelqu’un a essayé de créer un compte avec cette adresse.',
      },
    },

    resetPassword: {
      subject: 'Réinitialise ton mot de passe',
      preview:
        'Choisis un nouveau mot de passe pour retrouver l’accès à ton compte.',
      text: {
        title: 'Réinitialise ton mot de passe',
        information:
          'Mot de passe oublié ? Pas de souci. Choisis-en un nouveau avec le bouton ci-dessous.',
        button: 'Choisir un nouveau mot de passe',
        accidental:
          'Tu n’as rien demandé ? Ignore simplement cet e-mail. Ton mot de passe reste inchangé.',
      },
      footer: {
        cause:
          '$t(email:footer.cause) un nouveau mot de passe a été demandé pour ton compte.',
      },
    },

    verifyEmail: {
      subject: 'Confirme ton adresse e-mail',
      preview: 'Un clic et ton compte est prêt.',
      text: {
        title: 'Confirme ton adresse e-mail',
        information:
          'Dernière étape : confirme que cette adresse t’appartient. Tu pourras te connecter juste après.',
        button: 'Confirmer l’adresse e-mail',
        accidental:
          'Tu n’as pas créé de compte ? Ignore simplement cet e-mail.',
      },
      footer: {
        cause: '$t(email:footer.cause) tu as créé un compte.',
      },
    },
  },
};
