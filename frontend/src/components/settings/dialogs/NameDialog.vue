<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="t('subtitle')"
      icon="person"
      :width="480"
      @submit="onDialogOK(name.trim())"
      @cancel="onDialogCancel"
    >
      <q-input
        v-model="name"
        :label="t('label')"
        :rules="[
          (val?: string) => !!val?.trim() || t('rule.required'),
          (val: string) => val.trim().length >= 5 || t('rule.minlength'),
          (val: string) => val.length < 100 || t('rule.maxlength'),
        ]"
        autocomplete="name"
        autofocus
        outlined
        rounded
        hide-bottom-space
        data-test="profile-name"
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
          data-test="profile-name-save"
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
title: 'Name'
subtitle: 'Shown to the people you organise events with.'
label: 'Name'
rule:
  required: 'The name is required'
  minlength: 'The name is too short'
  maxlength: 'The name is too long'
action:
  cancel: 'Cancel'
  save: 'Save'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Name'
subtitle: 'Wird den Personen angezeigt, mit denen du Veranstaltungen organisierst.'
label: 'Name'
rule:
  required: 'Der Name ist erforderlich.'
  minlength: 'Der Name ist zu kurz.'
  maxlength: 'Der Name ist zu lang.'
action:
  cancel: 'Abbrechen'
  save: 'Speichern'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Nom'
subtitle: 'Visible par les personnes avec qui vous organisez des événements.'
label: 'Nom'
rule:
  required: 'Le nom est obligatoire.'
  minlength: 'Le nom est trop court.'
  maxlength: 'Le nom est trop long.'
action:
  cancel: 'Annuler'
  save: 'Enregistrer'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Imię i nazwisko'
subtitle: 'Widoczne dla osób, z którymi organizujesz wydarzenia.'
label: 'Imię i nazwisko'
rule:
  required: 'Nazwa jest wymagana.'
  minlength: 'Nazwa jest za krótka.'
  maxlength: 'Nazwa jest za długa.'
action:
  cancel: 'Anuluj'
  save: 'Zapisz'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Jméno'
subtitle: 'Zobrazuje se lidem, se kterými organizujete akce.'
label: 'Jméno'
rule:
  required: 'Jméno je povinné.'
  minlength: 'Jméno je příliš krátké.'
  maxlength: 'Jméno je příliš dlouhé.'
action:
  cancel: 'Zrušit'
  save: 'Uložit'
</i18n>
