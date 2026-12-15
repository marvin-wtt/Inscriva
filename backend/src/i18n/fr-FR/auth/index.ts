export default {
  email: {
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
