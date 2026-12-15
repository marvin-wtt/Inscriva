<template>
  <q-form
    @submit="onSave"
    @reset="onReset"
  >
    <div>
      <q-banner
        v-if="pendingEmail"
        class="bg-secondary-container text-on-secondary-container rounded-lg q-mb-md"
        data-test="email-change-pending"
      >
        <template #avatar>
          <q-icon name="mark_email_unread" />
        </template>
        {{ t('pending', { email: pendingEmail }) }}
      </q-banner>
      <div class="row q-col-gutter-md">
        <q-input
          v-model="data.email"
          :label="t('field.email.label')"
          type="email"
          autocomplete="email"
          :rules="[(val?: string) => !!val || t('field.email.rule.required')]"
          hide-bottom-space
          outlined
          rounded
          color="primary"
          class="col-12 col-md-6"
        >
          <template #prepend>
            <q-icon name="email" />
          </template>
        </q-input>

        <q-input
          v-model="confirmEmail"
          :label="t('field.confirmEmail.label')"
          type="email"
          autocomplete="email"
          :rules="[
            (val?: string) => !!val || t('field.confirmEmail.rule.required'),
            (val: string) =>
              val === data.email || t('field.confirmEmail.rule.match'),
          ]"
          hide-bottom-space
          outlined
          rounded
          color="primary"
          class="col-12 col-md-6"
        >
          <template #prepend>
            <q-icon name="email" />
          </template>
        </q-input>
      </div>
    </div>

    <div class="row items-center q-gutter-x-sm q-mt-md">
      <m-btn
        :label="t('action.save')"
        type="submit"
        color="primary"
      />
      <m-btn
        :label="t('action.reset')"
        type="reset"
        :disable="!isModified"
        flat
        color="primary"
      />
    </div>
  </q-form>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import type { Profile, ProfileUpdateData } from '@inscriva/common/entities';
import { computed, ref } from 'vue';
import { useDraft } from '@/composables/draft';

const { t } = useI18n();

const { profile, pendingEmail } = defineProps<{
  profile: Profile;
  /** Asked for, but not confirmed through the link sent to it yet */
  pendingEmail?: string | undefined;
}>();

const emit = defineEmits<{
  (e: 'save', data: ProfileUpdateData): void;
}>();

const toDraft = ({ email }: Profile) => ({ email });
const {
  draft: data,
  isModified: draftModified,
  reset,
} = useDraft(() => profile, { toDraft, initial: toDraft(profile) });

const confirmEmail = ref<string>();

const isModified = computed<boolean>(
  () => draftModified.value || !!confirmEmail.value,
);

function onSave() {
  emit('save', data.value);
}

function onReset() {
  reset();
  confirmEmail.value = undefined;
}
</script>

<style scoped></style>

<i18n lang="yaml" locale="en">
pending: 'We sent a link to {email}. Your email address changes once you open it.'
field:
  confirmEmail:
    label: 'Confirm E-Mail'
    rule:
      required: 'The e-mail is required.'
      match: 'The e-mail does not match.'
  email:
    label: 'E-Mail'
    rule:
      required: 'The e-mail is required.'

action:
  save: 'Update email'
  reset: 'Reset'
</i18n>

<i18n lang="yaml" locale="de">
pending: 'Wir haben einen Link an {email} geschickt. Deine E-Mail-Adresse ändert sich, sobald du ihn öffnest.'
field:
  confirmEmail:
    label: 'E-Mail bestätigen'
    rule:
      required: 'Die E-Mail ist erforderlich.'
      match: 'Die E-Mail-Adressen stimmen nicht überein.'
  email:
    label: 'E-Mail'
    rule:
      required: 'Die E-Mail ist erforderlich.'

action:
  save: 'E-Mail aktualisieren'
  reset: 'Zurücksetzen'
</i18n>

<i18n lang="yaml" locale="fr">
pending: 'Nous avons envoyé un lien à {email}. Ton adresse e-mail change dès que tu l’ouvres.'
field:
  confirmEmail:
    label: 'Confirmer l’e-mail'
    rule:
      required: 'L’e-mail est obligatoire.'
      match: 'Les e-mails ne correspondent pas.'
  email:
    label: 'E-mail'
    rule:
      required: 'L’e-mail est obligatoire.'

action:
  save: 'Mettre à jour l’e-mail'
  reset: 'Réinitialiser'
</i18n>

<i18n lang="yaml" locale="pl">
pending: 'Wysłaliśmy link na adres {email}. Twój adres e-mail zmieni się, gdy go otworzysz.'
field:
  confirmEmail:
    label: 'Potwierdź e-mail'
    rule:
      required: 'Adres e-mail jest wymagany.'
      match: 'Adresy e-mail nie są zgodne.'
  email:
    label: 'E-mail'
    rule:
      required: 'Adres e-mail jest wymagany.'

action:
  save: 'Zaktualizuj e-mail'
  reset: 'Resetuj'
</i18n>

<i18n lang="yaml" locale="cs">
pending: 'Poslali jsme odkaz na {email}. Tvoje e-mailová adresa se změní, jakmile ho otevřeš.'
field:
  confirmEmail:
    label: 'Potvrďte e-mail'
    rule:
      required: 'E-mail je povinný.'
      match: 'E-mailové adresy se neshodují.'
  email:
    label: 'E-mail'
    rule:
      required: 'E-mail je povinný.'

action:
  save: 'Aktualizovat e-mail'
  reset: 'Obnovit'
</i18n>
