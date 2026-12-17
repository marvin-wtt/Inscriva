<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="t('subtitle')"
      icon="key"
      :width="480"
      @submit="onDialogOK(name.trim())"
      @cancel="onDialogCancel"
    >
      <q-input
        v-model="name"
        :label="t('label')"
        :rules="[
          (val?: string) => !!val?.trim() || t('rule.required'),
          (val: string) => val.length <= 255 || t('rule.maxlength'),
        ]"
        autofocus
        outlined
        rounded
        hide-bottom-space
        data-test="passkey-name"
      />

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
          data-test="passkey-name-save"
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

const { name: initial } = defineProps<{
  name: string;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const { t } = useI18n();

const name = ref(initial);
</script>

<i18n lang="yaml" locale="en">
title: 'Rename passkey'
subtitle: 'Helps you tell your passkeys apart.'
label: 'Name'
rule:
  required: 'The name is required.'
  maxlength: 'The name is too long.'
action:
  cancel: 'Cancel'
  save: 'Save'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Passkey umbenennen'
subtitle: 'Damit du deine Passkeys auseinanderhalten kannst.'
label: 'Name'
rule:
  required: 'Der Name ist erforderlich.'
  maxlength: 'Der Name ist zu lang.'
action:
  cancel: 'Abbrechen'
  save: 'Speichern'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Renommer la clé d’accès'
subtitle: 'Pour distinguer facilement vos clés d’accès.'
label: 'Nom'
rule:
  required: 'Le nom est obligatoire.'
  maxlength: 'Le nom est trop long.'
action:
  cancel: 'Annuler'
  save: 'Enregistrer'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Zmień nazwę klucza dostępu'
subtitle: 'Ułatwia rozróżnienie kluczy dostępu.'
label: 'Nazwa'
rule:
  required: 'Nazwa jest wymagana.'
  maxlength: 'Nazwa jest za długa.'
action:
  cancel: 'Anuluj'
  save: 'Zapisz'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Přejmenovat přístupový klíč'
subtitle: 'Pomůže vám rozlišit vaše přístupové klíče.'
label: 'Název'
rule:
  required: 'Název je povinný.'
  maxlength: 'Název je příliš dlouhý.'
action:
  cancel: 'Zrušit'
  save: 'Uložit'
</i18n>
