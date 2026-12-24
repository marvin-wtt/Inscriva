<template>
  <!-- Registration is refused, the event team's included, while the form asks
       for data its privacy notice does not cover (`eventPrivacyCompliant`). This tells the managers
       why, while it still matters: registration open or about to open. -->
  <danger-card
    v-if="problems.length > 0"
    icon="gpp_maybe"
    data-test="privacy-compliance-notice"
  >
    <div class="text-subtitle1 text-weight-bold">{{ t('title') }}</div>
    <div
      v-for="problem in problems"
      :key="problem"
      class="text-body2 text-on-surface-variant"
    >
      {{ problem }}
    </div>

    <template
      v-if="canEdit"
      #actions
    >
      <m-btn
        :label="t('action.form')"
        error
        tonal
        no-caps
        :to="{ name: 'management.event.settings.form' }"
      />
      <m-btn
        :label="t('action.privacy')"
        error
        text
        no-caps
        :to="{ name: 'management.event.settings.privacy' }"
      />
    </template>
  </danger-card>

  <!-- What the team notes closes nothing: registrants hand over no data here. -->
  <q-banner
    v-if="noted.length > 0"
    rounded
    class="internal-notice"
    data-test="internal-fields-privacy-notice"
  >
    <template #avatar>
      <q-icon name="fact_check" />
    </template>
    <div class="text-subtitle2">{{ gt('internalFields.title') }}</div>
    {{ t('noted', { categories: categoryNames(noted) }) }}
    <template
      v-if="canEdit"
      #action
    >
      <m-btn
        :label="t('action.privacy')"
        text
        no-caps
        :to="{ name: 'management.event.settings.privacy' }"
      />
    </template>
  </q-banner>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { EventDetails } from '@inscriva/common/entities';
import { formPrivacyIssues, internalFieldsForm } from '@inscriva/common/form';
import { useInternalFields } from '@/composables/internalFields';
import type { PublishedPrivacyNotice } from '@inscriva/common/privacy';
import DangerCard from '@/components/common/DangerCard.vue';
import { usePrivacyNoticeService } from '@/services/PrivacyNoticeService';
import { usePermissions } from '@/composables/permissions';

const { event } = defineProps<{ event: EventDetails }>();

const { t } = useI18n();
const { t: gt } = useI18n({ useScope: 'global' });
const { can } = usePermissions();
const internalFields = useInternalFields();
const { fetchEventNotice } = usePrivacyNoticeService();

const canEdit = computed(() => can('event.edit'));

// Undefined while loading or when the lookup failed: then nothing is claimed.
const notice = ref<PublishedPrivacyNotice | undefined>();

watch(
  () => event.id,
  async (id) => {
    notice.value = undefined;
    try {
      notice.value = await fetchEventNotice(id);
    } catch {
      // A hint, not a gate: the server still refuses what it must.
    }
  },
  { immediate: true },
);

function categoryNames(keys: string[]): string {
  return keys.map((key) => gt(`privacy.dataCategory.${key}`)).join(', ');
}

/** What blocks registrations, as sentences; empty when nothing does. */
const problems = computed<string[]>(() => {
  // A closed registration loses nobody; the form editor still shows them.
  if (event.registrationStatus === 'closed' || !notice.value) {
    return [];
  }

  const issues = formPrivacyIssues(event.form, notice.value.notice);
  return [
    ...(issues.undeclared.length
      ? [
          t('undeclared', {
            categories: categoryNames(issues.undeclared),
          }),
        ]
      : []),
    ...(issues.uncovered.length
      ? [t('uncovered', { categories: categoryNames(issues.uncovered) })]
      : []),
  ];
});

/** What only the team's own fields hold and the notice leaves out. */
const noted = computed<string[]>(() => {
  const fields = (internalFields.value ?? []).filter(
    (field) => !field.archivedAt,
  );

  return notice.value
    ? formPrivacyIssues(internalFieldsForm(fields), notice.value.notice)
        .undeclared
    : [];
});
</script>

<style scoped>
.internal-notice {
  background: var(--md3-warning-container);
  color: var(--md3-on-warning-container);
}
</style>

<i18n lang="yaml" locale="en">
title: 'Registrations are refused'
undeclared: 'The form asks for {categories}, which the privacy notice does not list.'
uncovered: 'The form asks for {categories} without a consent question for it.'
noted: 'Your team notes {categories}, which the privacy notice does not list. Registration stays open, but complete the notice.'
action:
  form: 'Open the form'
  privacy: 'Privacy settings'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Anmeldungen werden abgelehnt'
undeclared: 'Das Formular fragt nach {categories}, die Datenschutzinformationen nennen das aber nicht.'
uncovered: 'Das Formular fragt nach {categories}, ohne dafür eine Einwilligung einzuholen.'
noted: 'Dein Team notiert {categories}, die Datenschutzinformationen nennen das aber nicht. Die Anmeldung bleibt offen, ergänze aber die Informationen.'
action:
  form: 'Formular öffnen'
  privacy: 'Datenschutz-Einstellungen'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Les inscriptions sont refusées'
undeclared: 'Le formulaire demande {categories}, que les informations sur la protection des données ne mentionnent pas.'
uncovered: 'Le formulaire demande {categories} sans question de consentement correspondante.'
noted: 'Ton équipe note {categories}, que les informations sur la protection des données ne mentionnent pas. Les inscriptions restent ouvertes, mais complète ces informations.'
action:
  form: 'Ouvrir le formulaire'
  privacy: 'Paramètres de confidentialité'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Zgłoszenia są odrzucane'
undeclared: 'Formularz pyta o {categories}, czego informacje o ochronie danych nie wymieniają.'
uncovered: 'Formularz pyta o {categories} bez pytania o zgodę.'
noted: 'Twój zespół zapisuje {categories}, czego informacje o ochronie danych nie wymieniają. Zapisy pozostają otwarte, ale uzupełnij te informacje.'
action:
  form: 'Otwórz formularz'
  privacy: 'Ustawienia prywatności'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Přihlášky jsou odmítány'
undeclared: 'Formulář se ptá na {categories}, což informace o ochraně osobních údajů neuvádějí.'
uncovered: 'Formulář se ptá na {categories} bez otázky na souhlas.'
noted: 'Tvůj tým si zapisuje {categories}, což informace o ochraně osobních údajů neuvádějí. Přihlašování zůstává otevřené, informace ale doplň.'
action:
  form: 'Otevřít formulář'
  privacy: 'Nastavení ochrany údajů'
</i18n>
