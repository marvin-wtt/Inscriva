<template>
  <page-state-handler :error>
    <registration-data-purged-state
      v-if="event?.registrationDataPurgedAt"
      class="absolute fit"
    />
    <result-table-interactive
      v-else
      class="absolute fit"
      :loading
      :questions="columns"
      :registrations="registrations ?? []"
      :templates="templates ?? []"
      :internal-fields="internalFields ?? []"
      :event
      @export="onTemplatesPrint"
    />
  </page-state-handler>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useRegistrationsStore } from '@/stores/registration-store';
import ResultTableInteractive from '@/components/event/table/ResultTableInteractive.vue';
import { useInternalFieldStore } from '@/stores/internal-field-store';
import { useTemplateStore } from '@/stores/template-store';
import { useRouteQueryParams } from '@/composables/useRouteQueryParams';
import type {
  TableColumnTemplate,
  TableTemplate,
} from '@inscriva/common/entities';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import RegistrationDataPurgedState from '@/components/privacy/RegistrationDataPurgedState.vue';
import RegistrationDetailsDialog from '@/components/event/table/dialogs/RegistrationDetailsDialog.vue';
import { formQuestionColumns } from '@/components/event/table/useTableTemplateList';
import type {
  PrintTablesPayload,
  PrintTablesResult,
  PrintTablesSelection,
} from '@/components/event/table/PrintTablesPayload';
import { openPrintIframe } from '@/utils/printIframe';
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { useObjectTranslation } from '@/composables/objectTranslation';

const eventDetailStore = useEventDetailsStore();
const { data: event } = storeToRefs(eventDetailStore);
const registrationStore = useRegistrationsStore();
const { data: registrations } = storeToRefs(registrationStore);
const templateStore = useTemplateStore();
const { data: templates } = storeToRefs(templateStore);
const internalFieldStore = useInternalFieldStore();
const { data: internalFields } = storeToRefs(internalFieldStore);

const router = useRouter();
const route = useRoute();
const { getStringQueryParam } = useRouteQueryParams();
const quasar = useQuasar();
const { t } = useI18n();
const { locale } = useI18n({ useScope: 'global' });
const { to } = useObjectTranslation();

// Started during setup, not awaited: the stores flag themselves loading before
// the first render, so the page renders its skeletons instead of an idle frame.
void loadPage();

async function loadPage(): Promise<void> {
  await Promise.allSettled([
    eventDetailStore.fetchData(),
    registrationStore.fetchData(),
    templateStore.fetchData(),
    internalFieldStore.fetchData(),
  ]);

  openLinkedRegistration();
}

function openLinkedRegistration(): void {
  const registrationId = getStringQueryParam('registrationId');
  if (!registrationId) {
    return;
  }

  const registration = registrations.value?.find(
    (r) => r.id === registrationId,
  );

  const removeQueryParam = () => {
    // Drop the param so refresh/back-nav doesn't reopen the dialog
    void router.replace({
      query: { ...route.query, registrationId: undefined },
    });
  };

  if (!registration) {
    removeQueryParam();
  }

  quasar
    .dialog({
      component: RegistrationDetailsDialog,
      componentProps: { registrationId },
    })
    .onDismiss(() => {
      removeQueryParam();
    });
}

const loading = computed<boolean>(() => {
  return (
    registrationStore.isLoading ||
    eventDetailStore.isLoading ||
    templateStore.isLoading ||
    internalFieldStore.isLoading
  );
});

// Templates count too: without them the table would silently fall back to the
// plain template instead of the one the user expects.
const error = computed<string | null>(() => {
  return (
    eventDetailStore.error ??
    registrationStore.error ??
    templateStore.error ??
    internalFieldStore.error
  );
});

const columns = computed<TableColumnTemplate[]>(() =>
  formQuestionColumns(event.value?.form),
);

function onTemplatesPrint({ templateIds, groups }: PrintTablesSelection) {
  if (!templateStore.data || !event.value) {
    return;
  }

  const templates = templateStore.data
    .filter((t) => templateIds.includes(t.id))
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  // Build payload
  const payload: PrintTablesPayload = {
    locale: locale.value,
    questions: columns.value,
    registrations: registrations.value ?? [],
    event: event.value,
    internalFields: internalFields.value ?? [],
    templates,
    groups,
    timestamp: new Date().toISOString(),
  };

  openPrintIframe('/print/tables', {
    messagePrefix: 'PRINT_TABLES',
    payload,
    // Render at A4 landscape printable size (the widest sheet) so the print
    // page lays out in a desktop-sized viewport instead of a 0x0 one.
    widthPx: 1032,
    heightPx: 1123,
    onError: (error) => {
      quasar.notify({
        type: 'negative',
        message: 'An error occurred while preparing the printout.',
        caption: error,
      });
    },
    onAfterPrint: (details) => {
      notifySmallTables(details as PrintTablesResult, templates);
    },
  });
}

function notifySmallTables(
  { smallTables }: PrintTablesResult,
  templates: TableTemplate[],
) {
  if (smallTables.length === 0) {
    return;
  }

  const percent = new Intl.NumberFormat(locale.value, { style: 'percent' });
  const tables = smallTables
    .map(({ templateId, scale }) => {
      const title = templates.find(({ id }) => id === templateId)?.title;
      return `${to(title)} (${percent.format(scale)})`;
    })
    .join(', ');

  quasar.notify({
    type: 'warning',
    message: t('print.small.message'),
    caption: t('print.small.caption', { tables }),
    // Mobile prints from another window: still there on return.
    timeout: 0,
    closeBtn: true,
  });
}
</script>

<i18n lang="yaml" locale="en">
print:
  small:
    message: 'Some text was printed very small'
    caption: '{tables}. Use fewer columns for larger text.'
</i18n>

<i18n lang="yaml" locale="de">
print:
  small:
    message: 'Manche Texte wurden sehr klein gedruckt'
    caption: '{tables}. Weniger Spalten ergeben größeren Text.'
</i18n>

<i18n lang="yaml" locale="fr">
print:
  small:
    message: 'Certains textes ont été imprimés en très petit'
    caption: '{tables}. Utilisez moins de colonnes pour agrandir le texte.'
</i18n>

<i18n lang="yaml" locale="pl">
print:
  small:
    message: 'Część tekstu wydrukowano bardzo małą czcionką'
    caption: '{tables}. Użyj mniejszej liczby kolumn, aby powiększyć tekst.'
</i18n>

<i18n lang="yaml" locale="cs">
print:
  small:
    message: 'Některé texty byly vytištěny velmi malým písmem'
    caption: '{tables}. Pro větší text použijte méně sloupců.'
</i18n>
