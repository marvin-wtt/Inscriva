<template>
  <q-list>
    <!-- Items of the host, e.g. the details dialog's form data -->
    <slot />

    <q-separator v-if="hasHostItems && hasViewItems" />

    <q-item
      v-if="!inDetails"
      v-close-popup
      clickable
      data-test="registration-details"
      @click="showDetails"
    >
      <q-item-section avatar>
        <q-icon name="info" />
      </q-item-section>
      <q-item-section>
        {{ t('option.details') }}
      </q-item-section>
    </q-item>

    <q-item
      v-if="canMessage"
      v-close-popup
      :disable="!hasEmail"
      clickable
      @click="sendMessage"
    >
      <q-item-section avatar>
        <q-icon name="mail" />
      </q-item-section>
      <q-item-section>
        {{ t('option.sendMessage') }}
      </q-item-section>
      <q-tooltip v-if="!hasEmail">
        {{ t('option.sendMessageDisabled') }}
      </q-tooltip>
    </q-item>

    <template v-if="canEdit">
      <q-separator v-if="hasHostItems || hasViewItems" />

      <q-item
        v-close-popup
        clickable
        @click="editItem"
      >
        <q-item-section avatar>
          <q-icon name="edit" />
        </q-item-section>
        <q-item-section>
          {{ t('option.edit') }}
        </q-item-section>
      </q-item>
      <q-item
        v-if="inDetails && multiCountry"
        v-close-popup
        clickable
        data-test="registration-move"
        @click="moveItem"
      >
        <q-item-section avatar>
          <q-icon name="swap_horiz" />
        </q-item-section>
        <q-item-section>
          {{ t('option.move') }}
        </q-item-section>
      </q-item>
      <q-item
        v-if="registration.status === 'PENDING'"
        v-close-popup
        clickable
        data-test="registration-review"
        @click="review(registration)"
      >
        <q-item-section avatar>
          <q-icon name="rule" />
        </q-item-section>
        <q-item-section>
          {{ t('option.review') }}
        </q-item-section>
      </q-item>
      <q-item
        v-else-if="registration.status === 'WAITLISTED'"
        v-close-popup
        clickable
        @click="accept(registration)"
      >
        <q-item-section avatar>
          <q-icon name="check_circle" />
        </q-item-section>
        <q-item-section>
          {{ t('option.accept') }}
        </q-item-section>
      </q-item>
    </template>

    <template v-if="!readonly && can('event.registrations.delete')">
      <q-separator v-if="hasHostItems || hasViewItems || canEdit" />

      <q-item
        v-close-popup
        class="text-negative"
        clickable
        @click="deleteItem"
      >
        <q-item-section avatar>
          <q-icon
            name="delete"
            color="negative"
          />
        </q-item-section>
        <q-item-section>
          {{ t('option.delete') }}
        </q-item-section>
      </q-item>
    </template>
  </q-list>
</template>

<script lang="ts" setup>
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import RegistrationEditor from '@/components/event/table/dialogs/RegistrationEditor.vue';

import { useEventDetailsStore } from '@/stores/event-details-store';
import { storeToRefs } from 'pinia';
import { computed, useSlots } from 'vue';
import type {
  Registration,
  RegistrationDeleteQuery,
} from '@inscriva/common/entities';
import { useRegistrationsStore } from '@/stores/registration-store';
import { usePermissions } from '@/composables/permissions';
import { useRegistrationDecision } from '@/components/event/table/registrationDecision';
import RegistrationDeleteDialog from '@/components/event/table/dialogs/RegistrationDeleteDialog.vue';
import RegistrationMoveDialog from '@/components/event/table/dialogs/RegistrationMoveDialog.vue';
import RegistrationDetailsDialog from '@/components/event/table/dialogs/RegistrationDetailsDialog.vue';
import RegistrationMessageDialog from '@/components/event/table/dialogs/RegistrationMessageDialog.vue';
import { useAPIService } from '@/services/APIService';

const {
  registration,
  readonly = false,
  inDetails = false,
} = defineProps<{
  registration: Registration;
  readonly?: boolean;
  // Set when rendered inside the details dialog itself: hides "Show details"
  // and offers the rare group change, kept out of the row menus.
  inDetails?: boolean;
}>();

const quasar = useQuasar();
const { t } = useI18n();
const apiService = useAPIService();
const eventDetailStore = useEventDetailsStore();
const registrationStore = useRegistrationsStore();
const {
  review,
  accept,
  hasTemplate: hasTemplateFor,
} = useRegistrationDecision();
const { data: eventData } = storeToRefs(eventDetailStore);
const { can } = usePermissions();
const slots = useSlots();

// Separators go only between groups that render, never doubled or trailing.
const hasHostItems = computed<boolean>(() => !!slots.default);
// Pending registrations can't be written to: the server refuses them.
const canMessage = computed<boolean>(
  () => can('event.messages.create') && registration.status !== 'PENDING',
);
const hasViewItems = computed<boolean>(() => !inDetails || canMessage.value);
const canEdit = computed<boolean>(
  () => !readonly && can('event.registrations.edit'),
);

const multiCountry = computed<boolean>(
  () => (eventData.value?.countries.length ?? 0) > 1,
);

// Rare, so it only changes the group: the answers, status and waiting list
// stay, and no message is sent.
function moveItem() {
  if (!eventData.value) {
    return;
  }

  quasar
    .dialog({
      component: RegistrationMoveDialog,
      componentProps: { registration, event: eventData.value },
    })
    .onOk(({ group }: { group: string }) => {
      void registrationStore.updateData(registration.id, { group });
    });
}

const hasEmail = computed<boolean>(() => {
  return !!registration.computedData.emails?.length;
});

function showDetails(): void {
  quasar.dialog({
    component: RegistrationDetailsDialog,
    componentProps: {
      registrationId: registration.id,
    },
  });
}

function sendMessage(): void {
  quasar.dialog({
    component: RegistrationMessageDialog,
    componentProps: {
      registration,
    },
  });
}

async function deleteItem(): Promise<void> {
  const hasTemplate = await hasTemplateFor(
    registration,
    'registration_canceled',
  );

  quasar
    .dialog({
      component: RegistrationDeleteDialog,
      componentProps: {
        registration,
        hasTemplate,
      },
    })
    .onOk((params: RegistrationDeleteQuery) => {
      void registrationStore.deleteData(registration.id, params);
    });
}

interface EditCallbackData {
  data: Record<string, unknown>;
  suppressMessage: boolean;
}

async function editItem(): Promise<void> {
  const hasTemplate = await hasTemplateFor(
    registration,
    'registration_updated',
  );

  quasar
    .dialog({
      component: RegistrationEditor,
      componentProps: {
        event: eventData.value,
        data: registration.data,
        group: registration.group,
        uploadFileFn: uploadFile,
        hasTemplate,
      },
    })
    .onOk(({ data, suppressMessage }: EditCallbackData) => {
      void registrationStore.updateData(
        registration.id,
        { data },
        { suppressMessage },
      );
    });
}

async function uploadFile(file: File): Promise<string> {
  const serviceFile = await apiService.createTemporaryFile({ file });

  return serviceFile.id;
}
</script>

<i18n lang="yaml" locale="en">
option:
  details: 'Show details'
  sendMessage: 'Send message'
  sendMessageDisabled: 'No email address available'
  edit: 'Edit'
  move: 'Change group'
  delete: 'Delete'
  accept: 'Accept'
  review: 'Review'
</i18n>

<i18n lang="yaml" locale="de">
option:
  details: 'Details anzeigen'
  sendMessage: 'Nachricht senden'
  sendMessageDisabled: 'Keine E-Mail-Adresse verfügbar'
  edit: 'Bearbeiten'
  move: 'Gruppe wechseln'
  delete: 'Löschen'
  accept: 'Akzeptieren'
  review: 'Prüfen'
</i18n>

<i18n lang="yaml" locale="fr">
option:
  details: 'Voir détails'
  sendMessage: 'Envoyer un message'
  sendMessageDisabled: 'Aucune adresse e-mail disponible'
  edit: 'Modifier'
  move: 'Changer de groupe'
  delete: 'Supprimer'
  accept: 'Accepter'
  review: 'Vérifier'
</i18n>

<i18n lang="yaml" locale="pl">
option:
  details: 'Pokaż szczegóły'
  sendMessage: 'Wyślij wiadomość'
  sendMessageDisabled: 'Brak dostępnego adresu e-mail'
  edit: 'Edytuj'
  move: 'Zmień grupę'
  delete: 'Usuń'
  accept: 'Akceptuj'
  review: 'Sprawdź'
</i18n>

<i18n lang="yaml" locale="cs">
option:
  details: 'Zobrazit podrobnosti'
  sendMessage: 'Odeslat zprávu'
  sendMessageDisabled: 'Není k dispozici žádná e-mailová adresa'
  edit: 'Upravit'
  move: 'Změnit skupinu'
  delete: 'Smazat'
  accept: 'Přijmout'
  review: 'Zkontrolovat'
</i18n>

<style scoped></style>
