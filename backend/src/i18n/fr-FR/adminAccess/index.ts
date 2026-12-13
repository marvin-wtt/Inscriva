export default {
  email: {
    granted: {
      event: {
        subject: 'Un administrateur a ouvert {{ name }}',
        preview: 'Accès administrateur temporaire à {{ name }}',
        text: {
          title: 'Un administrateur a ouvert {{ name }}',
          information:
            'Un administrateur a temporairement accès à tout cet événement, inscriptions comprises. ' +
            'L’accès prend fin automatiquement après {{ minutes }} minutes. Ses modifications apparaissent dans le journal d’activité.',
          reasonLabel: 'Motif indiqué',
          button: 'Ouvrir le journal d’activité',
        },
        footer: {
          cause: '$t(email:footer.cause) tu diriges cet événement.',
        },
      },
      newsletter: {
        subject: 'Un administrateur a ouvert {{ name }}',
        preview: 'Accès administrateur temporaire à {{ name }}',
        text: {
          title: 'Un administrateur a ouvert {{ name }}',
          information:
            'Un administrateur a temporairement accès à toute cette newsletter, abonnés compris. ' +
            'L’accès prend fin automatiquement après {{ minutes }} minutes.',
          reasonLabel: 'Motif indiqué',
          button: 'Ouvrir la newsletter',
        },
        footer: {
          cause:
            '$t(email:footer.cause) tu es propriétaire de cette newsletter.',
        },
      },
      organization: {
        subject: 'Un administrateur a ouvert {{ name }}',
        preview: 'Accès administrateur temporaire à {{ name }}',
        text: {
          title: 'Un administrateur a ouvert {{ name }}',
          information:
            'Un administrateur a temporairement accès à toute cette organisation. ' +
            'L’accès prend fin automatiquement après {{ minutes }} minutes.',
          reasonLabel: 'Motif indiqué',
          button: 'Ouvrir l’organisation',
        },
        footer: {
          cause: '$t(email:footer.cause) tu administres cette organisation.',
        },
      },
    },
  },
};
