export default {
  expense: {
    fetch: { error: 'Échec du chargement des dépenses' },
    create: { error: "Échec de l'enregistrement de la dépense" },
    update: { error: 'Échec de la mise à jour de la dépense' },
    delete: {
      success: 'Dépense supprimée',
      error: 'Échec de la suppression de la dépense',
    },
  },
  payout: {
    unsign: {
      success: 'Signature retirée',
      error: 'Impossible de retirer la signature',
    },
    sign: {
      success: 'Signé',
      error: "Échec de l'enregistrement de la signature",
    },
    fetch: { error: 'Échec du chargement des versements' },
    create: {
      success: 'Versement enregistré',
      error: "Échec de l'enregistrement du versement",
    },
    update: { error: 'Échec de la mise à jour du versement' },
    regenerate: {
      success: 'Versement régénéré',
      error: 'Impossible de régénérer le versement',
    },
    delete: {
      success: 'Versement annulé',
      error: "Échec de l'annulation du versement",
    },
  },
  income: {
    fetch: { error: 'Impossible de charger les recettes' },
    create: {
      success: 'Recette enregistrée',
      error: 'Impossible d’enregistrer la recette',
    },
    update: { error: 'Impossible de modifier la recette' },
    delete: {
      success: 'Recette supprimée',
      error: 'Impossible de supprimer la recette',
    },
  },
  financeFund: {
    fetch: { error: 'Impossible de charger les caisses' },
    create: { error: 'Impossible de créer la caisse' },
    update: { error: 'Impossible de modifier la caisse' },
    order: { error: 'Impossible de réordonner les caisses' },
    delete: { error: 'Impossible de supprimer la caisse' },
    feeFunds: { error: 'Impossible d’enregistrer les caisses des frais' },
  },
  fundTransfer: {
    fetch: { error: 'Impossible de charger les virements internes' },
    create: {
      success: 'Virement interne enregistré',
      error: 'Impossible d’enregistrer le virement interne',
    },
    attach: {
      success: 'Document joint',
      error: 'Échec de l’ajout du document',
    },
    update: { error: 'Impossible de modifier le virement interne' },
    delete: {
      success: 'Virement interne supprimé',
      error: 'Impossible de supprimer le virement interne',
    },
  },
  financeCategory: {
    fetch: { error: 'Échec du chargement des catégories' },
    create: { error: 'Échec de la création de la catégorie' },
    update: { error: 'Échec de la mise à jour de la catégorie' },
    order: { error: 'Échec du tri des catégories' },
    delete: { error: 'Échec de la suppression de la catégorie' },
  },
  finance: {
    download: { error: "Échec du téléchargement de l'export" },
    downloadReceipts: {
      progress: 'Préparation des justificatifs...',
      success: 'Justificatifs téléchargés',
      error: 'Échec du téléchargement des justificatifs',
    },
    uploadReceipt: { error: 'Échec de l’import du justificatif' },
    uploadScan: { error: 'Échec de l’import de la déclaration signée' },
    fetch: { error: 'Échec du chargement des finances' },
    updateSettings: {
      success: 'Paramètres enregistrés',
      error: "Échec de l'enregistrement des paramètres",
    },
    linkParty: {
      success: 'Rattaché au compte',
      error: 'Échec du rattachement',
    },
  },
  fee: {
    fetch: { error: "Échec du chargement des frais d'inscription" },
    record: {
      success: 'Paiement enregistré',
      error: "Échec de l'enregistrement du paiement",
    },
    amountDue: {
      success: 'Montant dû enregistré',
      error: "Échec de l'enregistrement du montant dû",
    },
    moveFunds: {
      success: 'Paiements déplacés',
      error: 'Échec du déplacement des paiements',
    },
    updatePayment: { error: 'Échec de la mise à jour du paiement' },
    deletePayment: {
      success: 'Paiement supprimé',
      error: 'Échec de la suppression du paiement',
    },
    refund: {
      success: 'Remboursement enregistré',
      error: "Échec de l'enregistrement du remboursement",
    },
    deleteRefund: {
      success: 'Remboursement supprimé',
      error: 'Échec de la suppression du remboursement',
    },
    requestPayment: { error: 'Échec de la demande de paiement' },
    resendRequest: {
      success: 'Demande renvoyée',
      error: 'Échec du renvoi de la demande',
    },
    sendReminder: {
      success: 'Rappel envoyé',
      error: 'Échec de l’envoi du rappel',
    },
    changeDueDate: {
      success: 'Échéance modifiée',
      error: 'Échec de la modification de l’échéance',
    },
    fetchCollection: {
      error: 'Échec du chargement des paramètres des demandes de paiement',
    },
    updateCollection: {
      success: 'Paramètres enregistrés',
      error: 'Échec de l’enregistrement des paramètres',
    },
  },
};
