<template>
  <!-- The passkey rows of a settings group, ending in "Add a passkey". -->
  <settings-row
    v-for="passkey in passkeys"
    :key="passkey.id"
    :icon="passkey.backedUp ? 'cloud_done' : 'key'"
    :label="passkey.name"
    :caption="caption(passkey)"
    data-test="passkey"
  >
    <template #side>
      <div class="row no-wrap">
        <m-btn
          icon="edit"
          color="on-surface-variant"
          flat
          round
          :aria-label="t('action.rename')"
          data-test="passkey-rename"
          @click="onRename(passkey)"
        />
        <m-btn
          icon="delete"
          color="error"
          flat
          round
          :aria-label="t('action.remove')"
          data-test="passkey-remove"
          @click="onRemove(passkey)"
        />
      </div>
    </template>
  </settings-row>

  <settings-row
    v-if="supported"
    icon="add"
    :label="t('action.add')"
    :caption="t('addCaption')"
    accent
    clickable
    :disable="loading"
    data-test="passkey-add"
    @click="emit('add')"
  >
    <template
      v-if="loading"
      #side
    >
      <q-spinner
        color="primary"
        size="20px"
      />
    </template>
  </settings-row>
  <settings-row
    v-else
    icon="block"
    :label="t('unsupported')"
  />
</template>

<script lang="ts" setup>
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import type { Passkey } from '@inscriva/common/entities';
import { passkeysSupported } from '@/lib/passkey';
import SettingsRow from '@/components/settings/SettingsRow.vue';

const { t, d } = useI18n();
const quasar = useQuasar();

const { passkeys, loading } = defineProps<{
  passkeys: Passkey[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: 'add'): void;
  (e: 'rename', passkeyId: string, name: string): void;
  (e: 'remove', passkeyId: string): void;
}>();

const supported = passkeysSupported();

function caption(passkey: Passkey): string {
  return [
    passkey.backedUp ? t('synced') : t('deviceOnly'),
    passkey.lastUsedAt
      ? t('lastUsed', { date: d(passkey.lastUsedAt, 'dateTime') })
      : t('neverUsed'),
  ].join(' · ');
}

const cancel = {
  label: t('action.cancel'),
  color: 'primary',
  flat: true,
  rounded: true,
};

function onRename(passkey: Passkey) {
  quasar
    .dialog({
      title: t('rename.title'),
      prompt: {
        model: passkey.name,
        type: 'text',
        isValid: (value: string) =>
          value.trim().length > 0 && value.length <= 255,
        outlined: true,
        rounded: true,
      },
      ok: {
        label: t('action.save'),
        color: 'primary',
        unelevated: true,
        rounded: true,
      },
      cancel,
    })
    .onOk((name: string) => {
      emit('rename', passkey.id, name.trim());
    });
}

function onRemove(passkey: Passkey) {
  quasar
    .dialog({
      title: t('remove.title'),
      message: t('remove.message', { name: passkey.name }),
      ok: {
        label: t('action.remove'),
        color: 'error',
        unelevated: true,
        rounded: true,
      },
      cancel,
    })
    .onOk(() => {
      emit('remove', passkey.id);
    });
}
</script>

<i18n lang="yaml" locale="en">
addCaption: 'Sign in with your fingerprint, face or screen lock.'
synced: 'Synced across your devices'
deviceOnly: 'Only on this device'
lastUsed: 'Last used {date}'
neverUsed: 'Not used yet'
unsupported: 'This browser doesn’t support passkeys.'
rename:
  title: 'Rename passkey'
remove:
  title: 'Remove passkey'
  message: 'You can no longer sign in with “{name}”. Remove it from the device or password manager as well.'
action:
  add: 'Add a passkey'
  rename: 'Rename'
  remove: 'Remove'
  save: 'Save'
  cancel: 'Cancel'
</i18n>

<i18n lang="yaml" locale="de">
addCaption: 'Melde dich mit Fingerabdruck, Gesicht oder Bildschirmsperre an.'
synced: 'Auf deinen Geräten synchronisiert'
deviceOnly: 'Nur auf diesem Gerät'
lastUsed: 'Zuletzt verwendet {date}'
neverUsed: 'Noch nicht verwendet'
unsupported: 'Dieser Browser unterstützt keine Passkeys.'
rename:
  title: 'Passkey umbenennen'
remove:
  title: 'Passkey entfernen'
  message: 'Du kannst dich nicht mehr mit „{name}“ anmelden. Entferne ihn auch vom Gerät oder aus dem Passwortmanager.'
action:
  add: 'Passkey hinzufügen'
  rename: 'Umbenennen'
  remove: 'Entfernen'
  save: 'Speichern'
  cancel: 'Abbrechen'
</i18n>

<i18n lang="yaml" locale="fr">
addCaption: 'Connectez-vous avec votre empreinte, votre visage ou le verrouillage de l’écran.'
synced: 'Synchronisée sur vos appareils'
deviceOnly: 'Uniquement sur cet appareil'
lastUsed: 'Dernière utilisation {date}'
neverUsed: 'Pas encore utilisée'
unsupported: 'Ce navigateur ne prend pas en charge les clés d’accès.'
rename:
  title: 'Renommer la clé d’accès'
remove:
  title: 'Supprimer la clé d’accès'
  message: 'Vous ne pourrez plus vous connecter avec « {name} ». Supprimez-la aussi de l’appareil ou du gestionnaire de mots de passe.'
action:
  add: 'Ajouter une clé d’accès'
  rename: 'Renommer'
  remove: 'Supprimer'
  save: 'Enregistrer'
  cancel: 'Annuler'
</i18n>

<i18n lang="yaml" locale="pl">
addCaption: 'Loguj się odciskiem palca, twarzą lub blokadą ekranu.'
synced: 'Synchronizowany między urządzeniami'
deviceOnly: 'Tylko na tym urządzeniu'
lastUsed: 'Ostatnio użyty {date}'
neverUsed: 'Jeszcze nie użyty'
unsupported: 'Ta przeglądarka nie obsługuje kluczy dostępu.'
rename:
  title: 'Zmień nazwę klucza dostępu'
remove:
  title: 'Usuń klucz dostępu'
  message: 'Nie zalogujesz się już kluczem „{name}”. Usuń go także z urządzenia lub menedżera haseł.'
action:
  add: 'Dodaj klucz dostępu'
  rename: 'Zmień nazwę'
  remove: 'Usuń'
  save: 'Zapisz'
  cancel: 'Anuluj'
</i18n>

<i18n lang="yaml" locale="cs">
addCaption: 'Přihlaste se otiskem prstu, obličejem nebo zámkem obrazovky.'
synced: 'Synchronizováno mezi zařízeními'
deviceOnly: 'Pouze na tomto zařízení'
lastUsed: 'Naposledy použito {date}'
neverUsed: 'Zatím nepoužito'
unsupported: 'Tento prohlížeč nepodporuje přístupové klíče.'
rename:
  title: 'Přejmenovat přístupový klíč'
remove:
  title: 'Odebrat přístupový klíč'
  message: 'Pomocí „{name}“ se již nepřihlásíte. Odeberte ho také ze zařízení nebo ze správce hesel.'
action:
  add: 'Přidat přístupový klíč'
  rename: 'Přejmenovat'
  remove: 'Odebrat'
  save: 'Uložit'
  cancel: 'Zrušit'
</i18n>
