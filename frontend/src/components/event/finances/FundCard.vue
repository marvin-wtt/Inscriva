<template>
  <!-- What one fund holds, and the movements that got it there. -->
  <q-card
    flat
    class="bg-surface-container rounded-xl column no-wrap"
    data-test="fund-card"
  >
    <q-card-section class="row items-center no-wrap q-gutter-x-md">
      <q-avatar
        color="tertiary-container"
        text-color="on-tertiary-container"
        :icon="fund.kind === 'CASH' ? 'payments' : 'account_balance'"
      />
      <div class="col text-subtitle1 text-weight-medium ellipsis">
        {{ to(fund.name) }}
      </div>
    </q-card-section>

    <q-card-section class="q-pt-none">
      <div
        class="text-h4 text-amount"
        :class="{ 'text-negative': (balance?.balance ?? 0) < 0 }"
      >
        {{ money(current) }}
      </div>
    </q-card-section>

    <q-card-section
      v-if="lines.length > 0"
      class="col q-pt-none"
    >
      <dl class="breakdown">
        <template
          v-for="line in lines"
          :key="line.key"
        >
          <dt>{{ t(line.key) }}</dt>
          <dd>{{ money(line.amount) }}</dd>
        </template>
      </dl>
    </q-card-section>

    <!-- Each side of a transfer, signed as it moved this fund: what still
         has to be made first, then the newest. -->
    <template v-if="rows.length > 0">
      <q-separator inset />
      <q-card-section class="col">
        <div class="text-overline text-on-surface-variant">
          {{ t('transfers') }}
        </div>
        <q-list dense>
          <q-item
            v-for="row in shownRows"
            :key="row.transfer.id"
            clickable
            class="q-px-none rounded-sm"
            data-test="fund-transfer-item"
            @click="emit('open', row.transfer)"
          >
            <q-item-section>
              <q-item-label class="row items-center no-wrap q-gutter-x-sm">
                <span class="text-mono">{{ row.transfer.label }}</span>
                <!-- Done, as on a settled payout: no date to cut off. -->
                <q-icon
                  v-if="row.transfer.transferredOn"
                  name="check"
                  color="positive"
                  size="16px"
                  role="img"
                  :aria-label="t('transferred')"
                />
                <q-badge
                  v-else
                  color="tertiary-container"
                  text-color="on-tertiary-container"
                  :label="t('toTransfer')"
                />
              </q-item-label>
              <q-item-label
                caption
                class="ellipsis"
              >
                {{
                  t(row.outgoing ? 'toFund' : 'fromFund', {
                    fund: fundName(row.other),
                  })
                }}
              </q-item-label>
            </q-item-section>
            <q-item-section
              side
              class="text-amount text-on-surface"
            >
              {{ row.outgoing ? '−' : '+' }}{{ money(row.transfer.amount) }}
            </q-item-section>
          </q-item>
        </q-list>
        <m-btn
          v-if="rows.length > LIMIT"
          :label="
            showAll ? t('showLess') : t('showAll', { count: rows.length })
          "
          color="primary"
          text
          rounded
          no-caps
          dense
          class="q-mt-xs"
          data-test="fund-transfers-toggle"
          @click="showAll = !showAll"
        />
      </q-card-section>
    </template>

    <!-- With money in it or a deficit, balancing out leads. -->
    <q-card-actions
      v-if="transferable"
      class="q-pa-md q-gutter-sm"
    >
      <m-btn
        :label="t('transfer')"
        color="primary"
        text
        rounded
        class="col"
        data-test="fund-transfer"
        @click="emit('transfer', false)"
      />
      <m-btn
        v-if="current !== 0"
        :label="t('settle')"
        color="primary"
        rounded
        class="col"
        data-test="fund-settle"
        @click="emit('transfer', true)"
      />
    </q-card-actions>
  </q-card>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import type {
  FinanceFund,
  FinanceFundBalance,
  FundTransfer,
} from '@inscriva/common/entities';
import { useFinanceFormat } from '@/composables/financeFormat';
import { useObjectTranslation } from '@/composables/objectTranslation';

const {
  fund,
  balance = undefined,
  transferable = false,
  transfers = [],
} = defineProps<{
  fund: FinanceFund;
  balance?: FinanceFundBalance | undefined;
  /** Offers transfers from the card, balancing out among them. */
  transferable?: boolean;
  /** The event's transfers; the card picks its own. */
  transfers?: readonly FundTransfer[];
}>();

const emit = defineEmits<{
  transfer: [toZero: boolean];
  open: [transfer: FundTransfer];
}>();

const { t } = useI18n();
const { money, fundName } = useFinanceFormat();

const LIMIT = 5;
const showAll = ref(false);

const rows = computed(() =>
  transfers
    .filter((tr) => tr.fromFundId === fund.id || tr.toFundId === fund.id)
    .map((transfer) => {
      const outgoing = transfer.fromFundId === fund.id;
      return {
        transfer,
        outgoing,
        other: outgoing ? transfer.toFundId : transfer.fromFundId,
      };
    })
    .sort(
      (a, b) =>
        Number(a.transfer.transferredOn !== null) -
          Number(b.transfer.transferredOn !== null) ||
        b.transfer.number - a.transfer.number,
    ),
);
const shownRows = computed(() =>
  showAll.value ? rows.value : rows.value.slice(0, LIMIT),
);
const { to } = useObjectTranslation();

const current = computed(() => balance?.balance ?? fund.openingBalance);

// Only what actually moved, signed as it affects the fund.
const lines = computed(() => {
  if (!balance) {
    return [];
  }
  const all = [
    { key: 'opening', amount: balance.opening },
    { key: 'income', amount: balance.income },
    { key: 'fees', amount: balance.fees },
    { key: 'expenses', amount: -balance.expenses },
    { key: 'refunds', amount: balance.refunds },
    { key: 'paidOut', amount: -balance.paidOut },
    { key: 'paidBack', amount: balance.paidBack },
    { key: 'transfersIn', amount: balance.transfersIn },
    { key: 'transfersOut', amount: -balance.transfersOut },
  ];
  return all.filter((line) => line.amount !== 0);
});
</script>

<style scoped>
.breakdown {
  display: grid;
  grid-template-columns: 1fr auto;
  row-gap: 4px;
  margin: 0;
}

.breakdown dt {
  color: var(--md3-on-surface-variant);
}

.breakdown dd {
  margin: 0;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
</style>

<i18n lang="yaml" locale="en">
transferred: 'Transferred'
transfers: 'Transfers'
toTransfer: 'To transfer'
toFund: 'to {fund}'
fromFund: 'from {fund}'
showAll: 'Show all ({count})'
showLess: 'Show less'
transfer: 'Transfer'
settle: 'Balance out'
opening: 'Opening balance'
income: 'Income'
fees: 'Fees'
expenses: 'Expenses'
refunds: 'Refunds'
paidOut: 'Paid out'
paidBack: 'Paid back'
transfersIn: 'Transfers in'
transfersOut: 'Transfers out'
</i18n>

<i18n lang="yaml" locale="de">
transferred: 'Umgebucht'
transfers: 'Umbuchungen'
toTransfer: 'Offen'
toFund: 'an {fund}'
fromFund: 'von {fund}'
showAll: 'Alle anzeigen ({count})'
showLess: 'Weniger anzeigen'
transfer: 'Umbuchen'
settle: 'Ausgleichen'
opening: 'Anfangsbestand'
income: 'Einnahmen'
fees: 'Beiträge'
expenses: 'Ausgaben'
refunds: 'Erstattungen'
paidOut: 'Ausgezahlt'
paidBack: 'Zurückgezahlt'
transfersIn: 'Umbuchungen hinein'
transfersOut: 'Umbuchungen hinaus'
</i18n>

<i18n lang="yaml" locale="fr">
transferred: 'Viré'
transfers: 'Virements'
toTransfer: 'À virer'
toFund: 'vers {fund}'
fromFund: 'depuis {fund}'
showAll: 'Tout afficher ({count})'
showLess: 'Afficher moins'
transfer: 'Virement'
settle: 'Solder'
opening: 'Solde initial'
income: 'Recettes'
fees: 'Participations'
expenses: 'Dépenses'
refunds: 'Remboursements'
paidOut: 'Versé'
paidBack: 'Rendu'
transfersIn: 'Virements reçus'
transfersOut: 'Virements émis'
</i18n>

<i18n lang="yaml" locale="pl">
transferred: 'Przeniesiono'
transfers: 'Przeniesienia'
toTransfer: 'Do przelania'
toFund: 'do {fund}'
fromFund: 'z {fund}'
showAll: 'Pokaż wszystkie ({count})'
showLess: 'Pokaż mniej'
transfer: 'Przenieś'
settle: 'Wyrównaj'
opening: 'Saldo początkowe'
income: 'Przychody'
fees: 'Opłaty'
expenses: 'Wydatki'
refunds: 'Zwroty'
paidOut: 'Wypłacono'
paidBack: 'Zwrócono'
transfersIn: 'Przeniesienia przychodzące'
transfersOut: 'Przeniesienia wychodzące'
</i18n>

<i18n lang="yaml" locale="cs">
transferred: 'Převedeno'
transfers: 'Převody'
toTransfer: 'K převodu'
toFund: 'do {fund}'
fromFund: 'z {fund}'
showAll: 'Zobrazit vše ({count})'
showLess: 'Zobrazit méně'
transfer: 'Převést'
settle: 'Vyrovnat'
opening: 'Počáteční stav'
income: 'Příjmy'
fees: 'Poplatky'
expenses: 'Výdaje'
refunds: 'Vratky'
paidOut: 'Vyplaceno'
paidBack: 'Vráceno'
transfersIn: 'Převody příchozí'
transfersOut: 'Převody odchozí'
</i18n>
