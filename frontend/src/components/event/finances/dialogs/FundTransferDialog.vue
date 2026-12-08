<template>
  <!-- Money moved between two funds: cash withdrawn, takings paid in. -->
  <responsive-dialog
    ref="dialogRef"
    :snap-points="['full']"
    persistent
    @hide="onDialogHide"
  >
    <dialog-card
      :title="transfer ? t('editTitle') : t('newTitle')"
      :width="520"
      no-form
      @cancel="onDialogCancel"
    >
      <template #header-actions>
        <div
          v-if="transfer"
          class="text-body2 text-on-surface-variant q-mt-sm"
        >
          {{ transfer.label }}
        </div>
        <m-btn
          v-if="quasar.screen.lt.sm"
          color="on-surface-variant"
          icon="close"
          flat
          round
          :aria-label="t('finance.action.close')"
          @click="onDialogCancel"
        />
      </template>

      <q-form
        ref="formRef"
        class="column no-wrap q-gutter-y-sm"
        @submit.prevent="save"
      >
        <amount-input
          v-model="form.amount"
          :currency
          :label="t('finance.field.amount')"
          :autofocus="!transfer"
          hide-bottom-space
          large
          data-test="transfer-amount"
        />

        <!-- Both funds, the swap between them on the side. -->
        <div class="row items-center no-wrap q-gutter-x-xs">
          <div class="col column no-wrap q-gutter-y-sm">
            <fund-select
              v-model="form.fromFundId"
              :label="t('from')"
              :keep="transfer?.fromFundId ?? null"
              data-test="transfer-from"
            />
            <fund-select
              v-model="form.toFundId"
              :label="t('to')"
              :keep="transfer?.toFundId ?? null"
              data-test="transfer-to"
            />
          </div>
          <m-btn
            icon="swap_vert"
            color="on-surface-variant"
            flat
            round
            :aria-label="t('swap')"
            @click="swap"
          >
            <q-tooltip>{{ t('swap') }}</q-tooltip>
          </m-btn>
        </div>
        <div
          v-if="sameFund"
          class="text-caption text-negative q-mt-xs"
        >
          {{ t('sameFund') }}
        </div>
        <!-- What the fund being balanced out holds once this is saved. -->
        <div
          v-else-if="settledAfter !== null"
          class="settle-row rounded-md row items-center justify-between q-px-md q-py-sm"
          data-test="transfer-settle-after"
        >
          <span class="text-body2">
            {{ t('afterwards', { fund: fundName(settle?.fundId) }) }}
          </span>
          <span
            class="text-amount text-weight-medium"
            :class="settledAfter === 0 ? 'text-positive' : 'text-warning'"
          >
            {{ money(settledAfter) }}
          </span>
        </div>

        <!-- Never a date ahead. A bank transfer may be ordered first and
             dated once it went through; cash moves on the spot. -->
        <event-date-input
          v-model="form.transferredOn"
          :label="t('transferredOn')"
          :hint="bank && !form.transferredOn ? t('toTransferHint') : undefined"
          :max="today"
          :clearable="bank"
          open-on-today
          data-test="transfer-date"
        />

        <q-input
          v-model="form.note"
          :label="t('finance.field.note')"
          maxlength="255"
          autogrow
          outlined
          rounded
          hide-bottom-space
          data-test="transfer-note"
        />
      </q-form>

      <template #actions>
        <m-btn
          v-if="!quasar.screen.lt.sm"
          :label="t('finance.action.cancel')"
          color="primary"
          text
          rounded
          @click="onDialogCancel"
        />
        <m-btn
          :label="t('finance.action.save')"
          :loading="saving"
          :disable="saving || !complete"
          color="primary"
          rounded
          data-test="transfer-save"
          @click="save"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts">
/** The fund a transfer starts from, with what it holds now. */
export interface FundSettlement {
  fundId: string;
  balance: number;
  /** Fills in the amount that brings it to zero. */
  toZero: boolean;
}
</script>

<script lang="ts" setup>
import { computed, reactive, ref, useTemplateRef, watch } from 'vue';
import { type QForm, useDialogPluginComponent, useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import type { FundTransfer } from '@inscriva/common/entities';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import AmountInput from '@/components/event/finances/AmountInput.vue';
import FundSelect from '@/components/event/finances/FundSelect.vue';
import EventDateInput from '@/components/event/EventDateInput.vue';
import { useFinanceFormat } from '@/composables/financeFormat';
import { useFundStore } from '@/stores/fund-store';
import { formatLocalDate } from '@/utils/date';

const { transfer = undefined, settle = undefined } = defineProps<{
  /** Edits this transfer instead of recording a new one. */
  transfer?: FundTransfer | undefined;
  /** Prefills a transfer out of this fund, or into it when it is short. */
  settle?: FundSettlement | undefined;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

const quasar = useQuasar();
const { t } = useI18n();
const { currency, money, fundName } = useFinanceFormat();
const fundStore = useFundStore();
const formRef = useTemplateRef<QForm>('formRef');

const today = formatLocalDate(new Date());
const [first, second] = fundStore.activeFunds;
// The counterpart of a settlement: the first other fund, changeable.
const other = settle
  ? (fundStore.activeFunds.find((fund) => fund.id !== settle.fundId)?.id ??
    null)
  : null;
// Money held moves out; a deficit is covered from the other fund.
const prefill = settle
  ? settle.balance >= 0
    ? {
        from: settle.fundId,
        to: other,
        amount: settle.toZero ? settle.balance : null,
      }
    : {
        from: other,
        to: settle.fundId,
        amount: settle.toZero ? -settle.balance : null,
      }
  : { from: second?.id ?? null, to: first?.id ?? null, amount: null };

const form = reactive({
  amount: transfer?.amount ?? prefill.amount,
  fromFundId: transfer?.fromFundId ?? prefill.from,
  toFundId: transfer?.toFundId ?? prefill.to,
  // A new bank transfer starts as ordered; cash has moved by now.
  transferredOn: transfer
    ? transfer.transferredOn
    : fundStore.isBankTransfer(prefill.from, prefill.to)
      ? null
      : today,
  note: transfer?.note ?? '',
});
const saving = ref(false);

const bank = computed(() =>
  fundStore.isBankTransfer(form.fromFundId, form.toFundId),
);
// Picking a cash box makes it a handover: that happened today.
watch(bank, (isBank) => {
  if (!isBank && form.transferredOn === null) {
    form.transferredOn = today;
  }
});

const sameFund = computed(
  () => form.fromFundId !== null && form.fromFundId === form.toFundId,
);
const complete = computed(
  () =>
    form.amount !== null &&
    form.fromFundId !== null &&
    form.toFundId !== null &&
    (bank.value || form.transferredOn !== null) &&
    !sameFund.value,
);

const settledAfter = computed<number | null>(() => {
  if (!settle) {
    return null;
  }
  const amount = form.amount ?? 0;
  if (form.fromFundId === settle.fundId) {
    return settle.balance - amount;
  }
  if (form.toFundId === settle.fundId) {
    return settle.balance + amount;
  }
  return null;
});

function swap() {
  [form.fromFundId, form.toFundId] = [form.toFundId, form.fromFundId];
}

async function save() {
  if (
    !(await formRef.value?.validate()) ||
    form.amount === null ||
    form.fromFundId === null ||
    form.toFundId === null ||
    (!bank.value && form.transferredOn === null) ||
    sameFund.value
  ) {
    return;
  }

  const data = {
    amount: form.amount,
    fromFundId: form.fromFundId,
    toFundId: form.toFundId,
    transferredOn: form.transferredOn,
    note: form.note.trim() || null,
  };

  saving.value = true;
  try {
    onDialogOK(
      transfer
        ? await fundStore.updateTransfer(transfer.id, data)
        : await fundStore.createTransfer(data),
    );
  } catch {
    // Reported by the store; the form stays for another try.
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.settle-row {
  background: var(--md3-surface-container-high);
}
</style>

<i18n lang="yaml" locale="en">
toTransferHint: 'Empty: still to transfer'
afterwards: '{fund} afterwards'
newTitle: 'Transfer between funds'
editTitle: 'Edit transfer'
from: 'From'
to: 'To'
swap: 'Swap'
sameFund: 'Pick two different funds.'
transferredOn: 'Transferred on'
</i18n>

<i18n lang="yaml" locale="de">
toTransferHint: 'Leer: noch zu überweisen'
afterwards: '{fund} danach'
newTitle: 'Umbuchung'
editTitle: 'Umbuchung bearbeiten'
from: 'Von'
to: 'An'
swap: 'Tauschen'
sameFund: 'Wähle zwei verschiedene Kassen.'
transferredOn: 'Umgebucht am'
</i18n>

<i18n lang="yaml" locale="fr">
toTransferHint: 'Vide : encore à virer'
afterwards: '{fund} ensuite'
newTitle: 'Virement interne'
editTitle: 'Modifier le virement'
from: 'De'
to: 'Vers'
swap: 'Inverser'
sameFund: 'Choisis deux caisses différentes.'
transferredOn: 'Viré le'
</i18n>

<i18n lang="yaml" locale="pl">
toTransferHint: 'Puste: jeszcze do przelania'
afterwards: '{fund} potem'
newTitle: 'Przeniesienie między kasami'
editTitle: 'Edytuj przeniesienie'
from: 'Z'
to: 'Do'
swap: 'Zamień'
sameFund: 'Wybierz dwie różne kasy.'
transferredOn: 'Data przeniesienia'
</i18n>

<i18n lang="yaml" locale="cs">
toTransferHint: 'Prázdné: ještě k převodu'
afterwards: '{fund} potom'
newTitle: 'Převod mezi pokladnami'
editTitle: 'Upravit převod'
from: 'Z'
to: 'Do'
swap: 'Prohodit'
sameFund: 'Vyber dvě různé pokladny.'
transferredOn: 'Převedeno dne'
</i18n>
