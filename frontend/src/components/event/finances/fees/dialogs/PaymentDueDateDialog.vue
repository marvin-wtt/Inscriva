<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('finance.fee.request.dueDateTitle')"
      :subtitle="`${name} · ${fee.reference}`"
      icon="event"
      @submit="submit"
      @cancel="onDialogCancel"
    >
      <div class="column no-wrap q-gutter-y-md">
        <event-date-input
          v-model="dueOn"
          :label="t('dueOn')"
          :hint="t('hint')"
          data-test="due-date-input"
        />
      </div>

      <template #actions>
        <m-btn
          :label="t('finance.action.cancel')"
          text
          rounded
          color="primary"
          @click="onDialogCancel"
        />
        <m-btn
          :label="t('finance.fee.request.save')"
          :loading="saving"
          :disable="!dueOn"
          rounded
          color="primary"
          type="submit"
          data-test="due-date-submit"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import type { RegistrationFee } from '@inscriva/common/entities';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import EventDateInput from '@/components/event/EventDateInput.vue';
import { useFeeStore } from '@/stores/fee-store';
import { feeName } from '@/utils/registrationFee';

const { fee } = defineProps<{ fee: RegistrationFee }>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

const { t } = useI18n();
const feeStore = useFeeStore();

const name = computed(() => feeName(fee));
const dueOn = ref<string | null | undefined>(fee.requests.at(-1)?.dueOn);
const saving = ref(false);

async function submit() {
  if (!dueOn.value) {
    return;
  }
  saving.value = true;
  try {
    onDialogOK(await feeStore.changeDueDate(fee.id, dueOn.value));
  } catch {
    // Reported by the store.
  } finally {
    saving.value = false;
  }
}
</script>

<i18n lang="yaml" locale="en">
dueOn: 'Due on'
hint: 'Reminders follow the new date. Their count stays, so none is added.'
</i18n>

<i18n lang="yaml" locale="de">
dueOn: 'Fällig am'
hint: 'Erinnerungen richten sich nach dem neuen Datum. Ihre Anzahl bleibt, es kommt keine hinzu.'
</i18n>

<i18n lang="yaml" locale="fr">
dueOn: 'Échéance'
hint: 'Les rappels suivent la nouvelle date. Leur nombre reste le même : aucun n’est ajouté.'
</i18n>

<i18n lang="yaml" locale="pl">
dueOn: 'Termin płatności'
hint: 'Przypomnienia dostosują się do nowej daty. Ich liczba się nie zmienia, żadne nie zostanie dodane.'
</i18n>

<i18n lang="yaml" locale="cs">
dueOn: 'Splatnost'
hint: 'Upomínky se řídí novým datem. Jejich počet zůstává, žádná nepřibude.'
</i18n>
