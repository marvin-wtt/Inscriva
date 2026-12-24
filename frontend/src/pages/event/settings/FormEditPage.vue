<template>
  <page-state-handler
    :error="error"
    :loading="loading"
  >
    <form-editor
      v-if="showEditor && eventData"
      :event="eventData"
      :restricted-access="restrictedAccess"
      :has-registrations="hasRegistrations"
      :save-form-func="saveForm"
      :save-theme-func="saveTheme"
      :save-file-func="saveFile"
    />
  </page-state-handler>
</template>

<script lang="ts" setup>
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useEventFilesStore } from '@/stores/event-files-store';
import { storeToRefs } from 'pinia';
import { useQuasar } from 'quasar';
import { useRegistrationsStore } from '@/stores/registration-store';
import FormEditor from '@/components/event/settings/form/FormEditor.vue';
import type { FormJson } from '@inscriva/common/entities';
import type { ITheme } from 'survey-core';
import EditorRestrictedAccessDialog from '@/components/event/settings/form/EditorRestrictedAccessDialog.vue';
import { createUuid } from '@/utils/uuid';
import { useBrokenEmails } from '@/composables/brokenEmails';

const quasar = useQuasar();
const router = useRouter();
const { t } = useI18n();
const eventDetailsStore = useEventDetailsStore();
const eventFileStore = useEventFilesStore();
const registrationStore = useRegistrationsStore();
const { data: eventData } = storeToRefs(eventDetailsStore);

const showEditor = ref<boolean>(false);
const restrictedAccess = ref<boolean>(false);

const hasRegistrations = computed<boolean>(
  () => (registrationStore.data?.length ?? 0) > 0,
);

const loading = computed<boolean>(() => {
  return eventDetailsStore.isLoading || registrationStore.isLoading;
});

const error = computed(() => {
  return eventDetailsStore.error || registrationStore.error;
});

// Only to say when an edit breaks one, so the editor doesn't wait for them.
const { emails: brokenEmails } = useBrokenEmails();

void loadPage();

async function loadPage() {
  await Promise.allSettled([
    eventDetailsStore.fetchData(),
    registrationStore.fetchData(),
  ]);

  if (!eventDetailsStore.data) {
    return;
  }

  if (registrationStore.data && registrationStore.data.length > 0) {
    quasar
      .dialog({
        component: EditorRestrictedAccessDialog,
        persistent: true,
      })
      .onOk(() => {
        restrictedAccess.value = true;
      })
      .onCancel(() => {
        restrictedAccess.value = false;
      })
      .onDismiss(() => {
        showEditor.value = true;
      });
  } else {
    showEditor.value = true;
  }
}

async function saveForm(form: FormJson): Promise<void> {
  const data = {
    form,
  };
  knownBroken ??= brokenEmailIds();

  await eventDetailsStore.updateData(data, 'error');

  notifyBrokenEmails();
}

// Kept between saves: the editor saves every change, a next one while the
// last is still running, and each email is only worth a word once.
let knownBroken: ReadonlySet<string> | undefined;

function brokenEmailIds(): Set<string> | undefined {
  return brokenEmails.value && new Set(brokenEmails.value.map(({ id }) => id));
}

function notifyBrokenEmails() {
  const before = knownBroken;
  knownBroken = brokenEmailIds();
  const count = before
    ? [...(knownBroken ?? [])].filter((id) => !before.has(id)).length
    : 0;
  if (count === 0) {
    return;
  }

  quasar.notify({
    type: 'warning',
    position: 'top',
    timeout: 10000,
    message: t('brokenEmails.message', count),
    actions: [
      {
        label: t('brokenEmails.show'),
        color: 'on-warning',
        handler: () => {
          void router.push({ name: 'management.event.settings.emails' });
        },
      },
    ],
  });
}

async function saveTheme(theme: ITheme): Promise<void> {
  const colorPalette = theme.colorPalette ?? 'light';

  const data = {
    themes: {
      ...eventDetailsStore.data?.themes,
      [colorPalette]: theme,
    },
  };

  await eventDetailsStore.updateData(data, 'error');
}

async function saveFile(file: File): Promise<string> {
  const eventId = eventData.value?.id;

  if (!eventId) {
    throw new Error('Event not defined');
  }

  // When file is selected via custom picker, then the file is already present
  // on the server. The editor references it by slot rather than a fixed URL,
  // which keeps it locale-aware and lets it survive the file being replaced.
  if ('id' in file && 'field' in file && typeof file.field === 'string') {
    return file.field;
  }

  const field = createUuid();
  await eventFileStore.createEntry({
    name: file.name.replace(/\.[^/.]+$/, ''),
    field,
    file,
    accessLevel: 'public',
  });

  return field;
}
</script>

<style>
.svc-creator {
  position: absolute;
}

/* Creator popups should be over navigation bar */
.sv-popup {
  z-index: 5000;
}
</style>

<i18n lang="yaml" locale="en">
brokenEmails:
  message: 'One automated email no longer matches the form | {n} automated emails no longer match the form'
  show: 'Show emails'
</i18n>

<i18n lang="yaml" locale="de">
brokenEmails:
  message: 'Eine automatische E-Mail passt nicht mehr zum Formular | {n} automatische E-Mails passen nicht mehr zum Formular'
  show: 'E-Mails anzeigen'
</i18n>

<i18n lang="yaml" locale="fr">
brokenEmails:
  message: 'Un e-mail automatique ne correspond plus au formulaire | {n} e-mails automatiques ne correspondent plus au formulaire'
  show: 'Afficher les e-mails'
</i18n>

<i18n lang="yaml" locale="pl">
brokenEmails:
  message: 'Jeden automatyczny e-mail nie pasuje już do formularza | Automatyczne e-maile niepasujące już do formularza: {n}'
  show: 'Pokaż e-maile'
</i18n>

<i18n lang="yaml" locale="cs">
brokenEmails:
  message: 'Jeden automatický e-mail už neodpovídá formuláři | Automatické e-maily, které už neodpovídají formuláři: {n}'
  show: 'Zobrazit e-maily'
</i18n>
