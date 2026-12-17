<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="t('subtitle')"
      icon="email"
      :width="480"
      @submit="onDialogOK(email.trim())"
      @cancel="onDialogCancel"
    >
      <div class="column no-wrap q-gutter-y-md">
        <q-input
          v-model="email"
          :label="t('field.email')"
          type="email"
          autocomplete="email"
          :rules="[
            (val?: string) => !!val || t('rule.required'),
            (val: string) => val.trim() !== current || t('rule.unchanged'),
          ]"
          autofocus
          outlined
          rounded
          hide-bottom-space
          data-test="profile-email"
        />
        <q-input
          v-model="confirmation"
          :label="t('field.confirmation')"
          type="email"
          autocomplete="email"
          :rules="[
            (val?: string) => !!val || t('rule.required'),
            (val: string) => val.trim() === email.trim() || t('rule.match'),
          ]"
          outlined
          rounded
          hide-bottom-space
        />
      </div>

      <template #actions>
        <m-btn
          :label="t('action.cancel')"
          color="primary"
          text
          @click="onDialogCancel"
        />
        <m-btn
          :label="t('action.send')"
          type="submit"
          color="primary"
          data-test="profile-email-save"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';

const { current } = defineProps<{
  current: string;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const { t } = useI18n();

const email = ref('');
const confirmation = ref('');
</script>

<i18n lang="yaml" locale="en">
title: 'Change email address'
subtitle: 'We send a link to the new address. It replaces the current one once you open it.'
field:
  email: 'New email address'
  confirmation: 'Repeat new email address'
rule:
  required: 'The e-mail is required.'
  unchanged: 'This is already your email address.'
  match: 'The e-mail does not match.'
action:
  cancel: 'Cancel'
  send: 'Send link'
</i18n>

<i18n lang="yaml" locale="de">
title: 'E-Mail-Adresse ändern'
subtitle: 'Wir schicken einen Link an die neue Adresse. Sie ersetzt die aktuelle, sobald du ihn öffnest.'
field:
  email: 'Neue E-Mail-Adresse'
  confirmation: 'Neue E-Mail-Adresse wiederholen'
rule:
  required: 'Die E-Mail ist erforderlich.'
  unchanged: 'Das ist bereits deine E-Mail-Adresse.'
  match: 'Die E-Mail-Adressen stimmen nicht überein.'
action:
  cancel: 'Abbrechen'
  send: 'Link senden'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Changer d’adresse e-mail'
subtitle: 'Nous envoyons un lien à la nouvelle adresse. Elle remplace l’adresse actuelle dès que vous l’ouvrez.'
field:
  email: 'Nouvelle adresse e-mail'
  confirmation: 'Répéter la nouvelle adresse e-mail'
rule:
  required: 'L’e-mail est obligatoire.'
  unchanged: 'C’est déjà votre adresse e-mail.'
  match: 'Les e-mails ne correspondent pas.'
action:
  cancel: 'Annuler'
  send: 'Envoyer le lien'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Zmień adres e-mail'
subtitle: 'Wyślemy link na nowy adres. Zastąpi on obecny, gdy otworzysz link.'
field:
  email: 'Nowy adres e-mail'
  confirmation: 'Powtórz nowy adres e-mail'
rule:
  required: 'Adres e-mail jest wymagany.'
  unchanged: 'To już jest Twój adres e-mail.'
  match: 'Adresy e-mail nie są zgodne.'
action:
  cancel: 'Anuluj'
  send: 'Wyślij link'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Změnit e-mailovou adresu'
subtitle: 'Na novou adresu pošleme odkaz. Jakmile ho otevřete, nahradí současnou.'
field:
  email: 'Nová e-mailová adresa'
  confirmation: 'Zopakujte novou e-mailovou adresu'
rule:
  required: 'E-mail je povinný.'
  unchanged: 'To už je vaše e-mailová adresa.'
  match: 'E-mailové adresy se neshodují.'
action:
  cancel: 'Zrušit'
  send: 'Odeslat odkaz'
</i18n>
