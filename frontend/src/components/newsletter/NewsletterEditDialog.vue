<template>
  <q-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <q-card class="q-dialog-plugin">
      <q-form
        @submit="onSubmit"
        @reset="onDialogCancel"
      >
        <q-card-section class="text-h6">
          {{ t('title') }}
        </q-card-section>

        <q-card-section class="q-pt-none q-gutter-md">
          <q-input
            v-model="name"
            :label="t('input.name.label')"
            :rules="[(val?: string) => !!val || t('input.name.rule.required')]"
            hide-bottom-space
            autofocus
            rounded
            outlined
          />
          <q-input
            v-model="description"
            :label="t('input.description.label')"
            type="textarea"
            rows="3"
            rounded
            outlined
          />
          <q-input
            v-model="replyTo"
            :label="t('input.replyTo.label')"
            type="email"
            rounded
            outlined
            clearable
          />
          <div>
            <q-toggle
              v-model="publicSignup"
              :label="t('input.publicSignup.label')"
              data-test="newsletter-public-signup"
            />
            <div class="text-caption text-on-surface-variant q-pl-sm">
              {{ t('input.publicSignup.hint') }}
            </div>
          </div>
        </q-card-section>

        <q-card-actions
          align="right"
          class="text-primary"
        >
          <q-btn
            :label="t('action.cancel')"
            type="reset"
            flat
            outline
            rounded
          />
          <q-btn
            :label="t('action.save')"
            type="submit"
            data-test="save"
            color="primary"
            rounded
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script lang="ts" setup>
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import { ref } from 'vue';
import type {
  Newsletter,
  NewsletterUpdateData,
} from '@inscriva/common/entities';

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const { t } = useI18n();

const { newsletter } = defineProps<{ newsletter?: Newsletter }>();
defineEmits([...useDialogPluginComponent.emits]);

const name = ref(newsletter?.name ?? '');
const description = ref(newsletter?.description ?? '');
const replyTo = ref(newsletter?.replyTo ?? '');
const publicSignup = ref(newsletter?.publicSignup ?? false);

function onSubmit() {
  const data: NewsletterUpdateData = {
    name: name.value,
    description: description.value || null,
    replyTo: replyTo.value || null,
    publicSignup: publicSignup.value,
  };
  onDialogOK(data);
}
</script>

<i18n lang="yaml" locale="en">
title: 'Edit Newsletter'
input:
  name:
    label: 'Name'
    rule:
      required: 'Name is required'
  description:
    label: 'Description (optional)'
  replyTo:
    label: 'Reply-To address (optional)'
  publicSignup:
    label: 'Public sign-up page'
    hint: 'Anyone with the link can subscribe. They only receive the newsletter after confirming by email.'
action:
  save: 'Save'
  cancel: 'Cancel'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Newsletter bearbeiten'
input:
  name:
    label: 'Name'
    rule:
      required: 'Name ist erforderlich'
  description:
    label: 'Beschreibung (optional)'
  replyTo:
    label: 'Reply-To-Adresse (optional)'
  publicSignup:
    label: 'Öffentliche Anmeldeseite'
    hint: 'Alle mit dem Link können sich anmelden. Sie erhalten den Newsletter erst, nachdem sie per E-Mail bestätigt haben.'
action:
  save: 'Speichern'
  cancel: 'Abbrechen'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Modifier la newsletter'
input:
  name:
    label: 'Nom'
    rule:
      required: 'Le nom est requis'
  description:
    label: 'Description (optionnel)'
  replyTo:
    label: 'Adresse de réponse (optionnel)'
  publicSignup:
    label: 'Page d’inscription publique'
    hint: 'Toute personne disposant du lien peut s’abonner. Elle ne reçoit la newsletter qu’après confirmation par e-mail.'
action:
  save: 'Enregistrer'
  cancel: 'Annuler'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Edytuj newsletter'
input:
  name:
    label: 'Nazwa'
    rule:
      required: 'Nazwa jest wymagana'
  description:
    label: 'Opis (opcjonalny)'
  replyTo:
    label: 'Adres odpowiedzi (opcjonalny)'
  publicSignup:
    label: 'Publiczna strona zapisu'
    hint: 'Każdy, kto ma link, może się zapisać. Newsletter otrzyma dopiero po potwierdzeniu e-mailem.'
action:
  save: 'Zapisz'
  cancel: 'Anuluj'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Upravit newsletter'
input:
  name:
    label: 'Název'
    rule:
      required: 'Název je povinný'
  description:
    label: 'Popis (volitelný)'
  replyTo:
    label: 'Adresa pro odpověď (volitelná)'
  publicSignup:
    label: 'Veřejná stránka pro přihlášení'
    hint: 'Přihlásit se může kdokoli s odkazem. Newsletter dostane až po potvrzení e-mailem.'
action:
  save: 'Uložit'
  cancel: 'Zrušit'
</i18n>

<style scoped></style>
