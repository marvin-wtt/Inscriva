<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      icon="savings"
      @submit="save"
      @cancel="onDialogCancel"
    >
      <fund-select
        v-model="fundId"
        :keep="payment.fundId"
        data-test="payment-fund-change"
      />

      <template #actions>
        <q-space />
        <m-btn
          :label="t('finance.action.cancel')"
          text
          rounded
          color="primary"
          @click="onDialogCancel"
        />
        <m-btn
          :label="t('finance.action.save')"
          :loading="saving"
          :disable="fundId === payment.fundId"
          rounded
          color="primary"
          type="submit"
          data-test="payment-fund-save"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import type { Payment } from '@inscriva/common/entities';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import FundSelect from '@/components/event/finances/FundSelect.vue';
import { useFeeStore } from '@/stores/fee-store';

const { payment } = defineProps<{ payment: Payment }>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

const { t } = useI18n();
const feeStore = useFeeStore();

const fundId = ref<string | null>(payment.fundId);
const saving = ref(false);

async function save() {
  if (!fundId.value || fundId.value === payment.fundId) {
    return;
  }
  saving.value = true;
  try {
    onDialogOK(await feeStore.updatePayment(payment, { fundId: fundId.value }));
  } catch {
    // Reported by the store.
  } finally {
    saving.value = false;
  }
}
</script>

<i18n lang="yaml" locale="en">
title: 'Change fund'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Kasse ändern'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Changer de caisse'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Zmień kasę'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Změnit pokladnu'
</i18n>
