<template>
  <q-form
    class="column no-wrap q-gutter-y-sm q-py-xs"
    @submit.prevent="submit"
  >
    <q-btn-toggle
      v-model="kind"
      :options="kinds"
      spread
      no-caps
      rounded
      unelevated
      toggle-color="primary"
      toggle-text-color="on-primary"
      color="surface-container-high"
      text-color="on-surface"
      data-test="fund-kind"
    />
    <translated-input
      v-model="name"
      :label="t('name')"
      :locales
      :rules="[(val: unknown) => !!val || t('finance.validation.name')]"
      lazy-rules="ondemand"
      maxlength="100"
      autofocus
      outlined
      rounded
      dense
      hide-bottom-space
      data-test="fund-name"
      @keydown.esc="emit('cancel')"
    />
    <!-- Printed on bank transfers into it; optional until known. -->
    <payout-bank-account-fields
      v-if="kind === 'ACCOUNT'"
      v-model="bankAccount"
      default-holder=""
    />
    <!-- Already there when the event's records start: counts only here. -->
    <amount-input
      v-model="opening"
      :currency
      :label="t('opening')"
      :required="false"
      allow-zero
      hide-bottom-space
      data-test="fund-opening"
    />
    <div class="row justify-end q-gutter-x-sm">
      <m-btn
        :label="t('finance.action.cancel')"
        color="primary"
        text
        rounded
        @click="emit('cancel')"
      />
      <m-btn
        type="submit"
        :label="t('finance.action.save')"
        :loading="saving"
        color="primary"
        rounded
        data-test="fund-save"
      />
    </div>
  </q-form>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import type {
  BankAccount,
  FinanceFundKind,
  Translatable,
} from '@inscriva/common/entities';
import PayoutBankAccountFields from '@/components/event/finances/PayoutBankAccountFields.vue';
import { isBankAccountValid } from '@/composables/payoutBankAccount';
import AmountInput from '@/components/event/finances/AmountInput.vue';
import TranslatedInput from '@/components/common/inputs/TranslatedInput.vue';

const {
  currency,
  locales,
  initialName = undefined,
  initialKind = 'ACCOUNT',
  initialBankAccount = null,
  initialOpening = 0,
  saving = false,
} = defineProps<{
  currency: string;
  locales: string[];
  initialName?: Translatable | undefined;
  initialKind?: FinanceFundKind;
  initialBankAccount?: BankAccount | null;
  initialOpening?: number;
  saving?: boolean;
}>();

export interface FundFormValue {
  name: Translatable;
  kind: FinanceFundKind;
  bankAccount: BankAccount | null;
  openingBalance: number;
}

const emit = defineEmits<{ save: [value: FundFormValue]; cancel: [] }>();

const { t } = useI18n();

const name = ref<Translatable | undefined>(initialName && { ...initialName });
const opening = ref<number | null>(initialOpening || null);
const kind = ref<FinanceFundKind>(initialKind);
const bankAccount = ref<BankAccount | null>(initialBankAccount);

const kinds = computed(() => [
  { value: 'ACCOUNT', label: t('account'), icon: 'account_balance' },
  { value: 'CASH', label: t('cash'), icon: 'payments' },
]);

function submit() {
  // Trimmed, with empty translations dropped.
  const entries = Object.entries(name.value ?? {})
    .map(([locale, text]) => [locale, text.trim()] as const)
    .filter(([, text]) => text);
  const account = kind.value === 'ACCOUNT' ? bankAccount.value : null;
  if (entries.length > 0 && isBankAccountValid(account)) {
    emit('save', {
      name: Object.fromEntries(entries),
      kind: kind.value,
      bankAccount: account,
      openingBalance: opening.value ?? 0,
    });
  }
}
</script>

<i18n lang="yaml" locale="en">
account: 'Account'
cash: 'Cash box'
name: 'Name'
opening: 'Opening balance (optional)'
</i18n>

<i18n lang="yaml" locale="de">
account: 'Konto'
cash: 'Barkasse'
name: 'Name'
opening: 'Anfangsbestand (optional)'
</i18n>

<i18n lang="yaml" locale="fr">
account: 'Compte'
cash: 'Caisse'
name: 'Nom'
opening: 'Solde initial (facultatif)'
</i18n>

<i18n lang="yaml" locale="pl">
account: 'Konto'
cash: 'Kasa gotówkowa'
name: 'Nazwa'
opening: 'Saldo początkowe (opcjonalnie)'
</i18n>

<i18n lang="yaml" locale="cs">
account: 'Účet'
cash: 'Hotovostní pokladna'
name: 'Název'
opening: 'Počáteční stav (nepovinné)'
</i18n>
