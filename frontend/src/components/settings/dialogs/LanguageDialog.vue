<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="t('subtitle')"
      icon="translate"
      :width="440"
      @submit="onDialogOK(selected)"
      @cancel="onDialogCancel"
    >
      <q-list
        class="rounded-lg"
        data-test="profile-language"
      >
        <q-item
          v-for="language in APP_LANGUAGES"
          :key="language.value"
          tag="label"
          clickable
          class="rounded-lg"
        >
          <q-item-section avatar>
            <country-icon :locale="language.value" />
          </q-item-section>
          <q-item-section>{{ language.label }}</q-item-section>
          <q-item-section side>
            <q-radio
              v-model="selected"
              :val="language.value"
              color="primary"
            />
          </q-item-section>
        </q-item>
      </q-list>

      <template #actions>
        <m-btn
          :label="t('action.cancel')"
          color="primary"
          text
          @click="onDialogCancel"
        />
        <m-btn
          :label="t('action.save')"
          type="submit"
          color="primary"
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
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import { APP_LANGUAGES, sameLanguage } from '@/utils/appLocale';

const { locale } = defineProps<{
  locale: string;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const { t } = useI18n();

// An `en-US` account starts on English rather than on nothing.
const selected = ref<string>(
  APP_LANGUAGES.find((language) => sameLanguage(language.value, locale))
    ?.value ?? locale,
);
</script>

<i18n lang="yaml" locale="en">
title: 'Language'
subtitle: 'The language of the emails we send you.'
action:
  cancel: 'Cancel'
  save: 'Save'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Sprache'
subtitle: 'Die Sprache der E-Mails, die wir dir schicken.'
action:
  cancel: 'Abbrechen'
  save: 'Speichern'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Langue'
subtitle: 'La langue des e-mails que nous vous envoyons.'
action:
  cancel: 'Annuler'
  save: 'Enregistrer'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Język'
subtitle: 'Język e-maili, które do Ciebie wysyłamy.'
action:
  cancel: 'Anuluj'
  save: 'Zapisz'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Jazyk'
subtitle: 'Jazyk e-mailů, které vám posíláme.'
action:
  cancel: 'Zrušit'
  save: 'Uložit'
</i18n>
