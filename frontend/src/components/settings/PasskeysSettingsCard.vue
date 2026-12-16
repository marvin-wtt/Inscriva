<template>
  <div>
    <div class="text-body2 text-on-surface-variant q-mb-md">
      {{ t('description') }}
    </div>

    <q-list
      v-if="passkeys.length > 0"
      separator
      data-test="passkey-list"
    >
      <q-item
        v-for="passkey in passkeys"
        :key="passkey.id"
        class="q-px-none"
        data-test="passkey"
      >
        <q-item-section avatar>
          <q-icon name="key" />
        </q-item-section>

        <q-item-section>
          <q-item-label>{{ passkey.name }}</q-item-label>
          <q-item-label caption>
            <q-icon
              :name="passkey.backedUp ? 'cloud_done' : 'smartphone'"
              size="xs"
            />
            {{ passkey.backedUp ? t('synced') : t('deviceOnly') }}
          </q-item-label>
          <q-item-label caption>
            {{
              passkey.lastUsedAt
                ? t('lastUsed', { date: d(passkey.lastUsedAt, 'dateTime') })
                : t('neverUsed')
            }}
            ·
            {{ t('added', { date: d(passkey.createdAt, 'date') }) }}
          </q-item-label>
        </q-item-section>

        <q-item-section side>
          <div class="row no-wrap">
            <m-btn
              icon="edit"
              color="primary"
              text
              round
              :aria-label="t('action.rename')"
              data-test="passkey-rename"
              @click="onRename(passkey)"
            />
            <m-btn
              icon="delete"
              color="error"
              text
              round
              :aria-label="t('action.remove')"
              :disable="keepLast"
              data-test="passkey-remove"
              @click="onRemove(passkey)"
            />
          </div>
        </q-item-section>
      </q-item>
    </q-list>

    <div
      v-if="keepLast"
      class="text-body2 text-on-surface-variant q-mt-sm"
      data-test="passkey-remove-last"
    >
      {{ t('last') }}
    </div>

    <div
      v-if="supported"
      class="row q-mt-md"
    >
      <m-btn
        :label="t('action.add')"
        icon="add"
        color="primary"
        rounded
        :loading
        data-test="passkey-add"
        @click="emit('add')"
      />
    </div>
    <div
      v-else
      class="text-body2 text-on-surface-variant q-mt-md"
    >
      {{ t('unsupported') }}
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import type { Passkey } from '@inscriva/common/entities';
import { passkeysSupported } from '@/lib/passkey';

const { t, d } = useI18n();
const quasar = useQuasar();

const { passkeys, loading, keepLast } = defineProps<{
  passkeys: Passkey[];
  loading?: boolean;
  // The only passkey is the user's only second factor
  keepLast?: boolean;
}>();

const emit = defineEmits<{
  (e: 'add'): void;
  (e: 'rename', passkeyId: string, name: string): void;
  (e: 'remove', passkeyId: string): void;
}>();

const supported = passkeysSupported();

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
description: 'Sign in with your fingerprint, face or screen lock instead of your password and a code. A passkey on your phone also works on your computer: choose “use a phone” when signing in and scan the QR code.'
synced: 'Synced across your devices'
deviceOnly: 'Only on this device'
lastUsed: 'Last used {date}'
neverUsed: 'Not used yet'
added: 'added {date}'
unsupported: 'This browser doesn’t support passkeys.'
last: 'Add another passkey or an authenticator app before removing this one. Your account always needs a second factor.'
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
description: 'Melde dich mit Fingerabdruck, Gesicht oder Bildschirmsperre an statt mit Passwort und Code. Ein Passkey auf deinem Handy funktioniert auch am Computer: Wähle bei der Anmeldung „Handy verwenden“ und scanne den QR-Code.'
synced: 'Auf deinen Geräten synchronisiert'
deviceOnly: 'Nur auf diesem Gerät'
lastUsed: 'Zuletzt verwendet {date}'
neverUsed: 'Noch nicht verwendet'
added: 'hinzugefügt am {date}'
unsupported: 'Dieser Browser unterstützt keine Passkeys.'
last: 'Füge einen weiteren Passkey oder eine Authenticator-App hinzu, bevor du diesen entfernst. Dein Konto braucht immer einen zweiten Faktor.'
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
description: 'Connectez-vous avec votre empreinte, votre visage ou le verrouillage de l’écran au lieu du mot de passe et d’un code. Une clé d’accès sur votre téléphone fonctionne aussi sur votre ordinateur : choisissez « utiliser un téléphone » lors de la connexion et scannez le code QR.'
synced: 'Synchronisée sur vos appareils'
deviceOnly: 'Uniquement sur cet appareil'
lastUsed: 'Dernière utilisation {date}'
neverUsed: 'Pas encore utilisée'
added: 'ajoutée le {date}'
unsupported: 'Ce navigateur ne prend pas en charge les clés d’accès.'
last: 'Ajoutez une autre clé d’accès ou une application d’authentification avant de supprimer celle-ci. Votre compte a toujours besoin d’un second facteur.'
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
description: 'Loguj się odciskiem palca, twarzą lub blokadą ekranu zamiast hasłem i kodem. Klucz dostępu na telefonie działa też na komputerze: przy logowaniu wybierz „użyj telefonu” i zeskanuj kod QR.'
synced: 'Synchronizowany między urządzeniami'
deviceOnly: 'Tylko na tym urządzeniu'
lastUsed: 'Ostatnio użyty {date}'
neverUsed: 'Jeszcze nie użyty'
added: 'dodany {date}'
unsupported: 'Ta przeglądarka nie obsługuje kluczy dostępu.'
last: 'Dodaj inny klucz dostępu lub aplikację uwierzytelniającą, zanim usuniesz ten. Twoje konto zawsze potrzebuje drugiego składnika.'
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
description: 'Přihlaste se otiskem prstu, obličejem nebo zámkem obrazovky místo hesla a kódu. Přístupový klíč v telefonu funguje i na počítači: při přihlášení zvolte „použít telefon“ a naskenujte QR kód.'
synced: 'Synchronizováno mezi zařízeními'
deviceOnly: 'Pouze na tomto zařízení'
lastUsed: 'Naposledy použito {date}'
neverUsed: 'Zatím nepoužito'
added: 'přidáno {date}'
unsupported: 'Tento prohlížeč nepodporuje přístupové klíče.'
last: 'Než tento odeberete, přidejte další přístupový klíč nebo ověřovací aplikaci. Váš účet vždy potřebuje druhý faktor.'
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
