export default {
  email: {
    reason: '$t(email:footer.cause) tu t’es inscrit(e) à cet événement.',
    privacyLink:
      'Informations sur la protection des données pour cet événement',
    changes: {
      cleared: 'supprimé',
      file: 'fichier mis à jour',
      sensitive: 'modifié',
    },
    payment: {
      payPage: 'Ouvrir la page de paiement',
      bankTransfer: 'Virement bancaire',
      holder: 'Titulaire du compte',
      iban: 'IBAN',
      bic: 'BIC',
      amount: 'Montant',
      reference: 'Référence',
      cash: 'Paiement de {{amount}} en espèces sur place, référence {{reference}}.',
    },
    managerNotification: {
      accepted: {
        subject: 'Nouvelle inscription | {{ event.name }}',
        preview: 'Nouvelle inscription pour {{ event.name }}',
        text: {
          title: 'Nouvelle inscription',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} vient de s’inscrire à {{ event.name }}. L’inscription a été acceptée.',
          button: 'Voir l’inscription',
        },
        footer: {
          cause: '$t(email:footer.cause) tu es un contact de cet événement.',
        },
      },
      waitlisted: {
        subject: 'Nouvelle inscription sur liste d’attente | {{ event.name }}',
        preview:
          'Nouvelle inscription sur liste d’attente pour {{ event.name }}',
        text: {
          title: 'Nouvelle inscription sur liste d’attente',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} vient de s’inscrire à {{ event.name }}. Il n’y a plus de place, l’inscription est donc sur liste d’attente.',
          button: 'Voir l’inscription',
        },
        footer: {
          cause: '$t(email:footer.cause) tu es un contact de cet événement.',
        },
      },
      pending: {
        subject: 'Action requise : nouvelle inscription | {{ event.name }}',
        preview:
          'Une nouvelle inscription pour {{ event.name }} attend ta vérification',
        text: {
          title: 'Ta vérification est nécessaire',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} vient de s’inscrire à {{ event.name }}. L’inscription reste en attente jusqu’à ce que tu l’acceptes ou la mettes sur liste d’attente.',
          button: 'Vérifier l’inscription',
        },
        footer: {
          cause: '$t(email:footer.cause) tu es un contact de cet événement.',
        },
      },
      review: {
        subject:
          'À vérifier avant d’accepter : nouvelle inscription | {{ event.name }}',
        preview:
          'Une nouvelle inscription pour {{ event.name }} doit être vérifiée attentivement',
        text: {
          title: 'Vérifie cette inscription avant de l’accepter',
          information:
            '{{ registration.firstName }} {{ registration.lastName }} vient de s’inscrire à {{ event.name }}, mais son navigateur a affiché une autre formulation des questions conservées comme preuve que celle enregistrée. L’inscription reste en attente. Compare les deux versions et clarifie avec la personne inscrite avant de l’accepter.',
          button: 'Vérifier l’inscription',
        },
        footer: {
          cause: '$t(email:footer.cause) tu es un contact de cet événement.',
        },
      },
    },
    messageBounced: {
      subject: 'Message non distribué | {{ event.name }}',
      preview:
        'Un message à {{ recipient }} n’a pas pu être distribué pour {{ event.name }}',
      text: {
        title: 'Ton message n’a pas été distribué',
        information:
          '« {{ messageSubject }} » à {{ recipient }} pour {{ event.name }} n’a pas pu être distribué. Vérifie l’adresse e-mail de cette inscription.',
        button: 'Voir les inscriptions',
      },
      footer: {
        cause: '$t(email:footer.cause) tu es un contact de cet événement.',
      },
    },
  },
  export: {
    readme: {
      title: 'Tes données pour {{eventName}}',
      intro:
        'Cette archive contient tout ce qui est enregistré sur l’inscription de {{name}} à {{eventName}}, à la date du {{exportedAt}}.',
      json: 'toutes les données dans un format lisible par machine',
      csv: 'tes réponses au formulaire, une par ligne',
      files: 'les fichiers envoyés avec l’inscription',
      proof:
        'les documents liés dans les questions conservées comme preuve, tels qu’ils étaient affichés',
      emails: 'les e-mails qui t’ont été envoyés à ce sujet',
      contact:
        'Pour toute question sur tes données, adresse-toi à l’organisateur de l’événement.',
    },
    column: {
      question: 'Question',
      answer: 'Réponse',
    },
  },
};
