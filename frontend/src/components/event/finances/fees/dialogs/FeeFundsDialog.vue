<template>
  <!-- The default fund for new payments, of one group or of each, and a way to
       move the payments already recorded: a wrong default fixed in one go. -->
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="
        forGroup
          ? t('groupTitle', { group: groupLabel(forGroup) })
          : t('finance.fee.funds')
      "
      icon="savings"
      @submit="save"
      @cancel="onDialogCancel"
    >
      <div class="column no-wrap q-gutter-y-md">
        <div class="text-body2 text-on-surface-variant">
          {{ t('hint') }}
        </div>

        <div
          v-for="group in groups"
          :key="group"
          class="column no-wrap q-gutter-y-sm"
          :data-test="`fee-funds-${group}`"
        >
          <fund-select
            :model-value="selected(group)"
            :label="groups.length > 1 ? groupLabel(group) : t('fund')"
            :keep="current[group] ?? null"
            :disable="!canConfigure"
            :hint="lockedHint"
            :data-test="`fee-funds-select-${group}`"
            @update:model-value="(id) => choose(group, id)"
          />
          <!-- Payments elsewhere: some there on purpose, so each is a choice. -->
          <template v-if="canAdjust">
            <q-checkbox
              v-for="holding in holdings(group)"
              :key="holding.fundId"
              :model-value="moves.has(moveKey(group, holding.fundId))"
              :label="
                t(
                  'move',
                  {
                    fund: fundName(holding.fundId),
                    target: fundName(selected(group)),
                    amount: holdingAmount(holding),
                  },
                  holding.count,
                )
              "
              dense
              class="q-ml-sm"
              :data-test="`fee-funds-move-${group}-${holding.fundId}`"
              @update:model-value="toggleMove(group, holding.fundId, $event)"
            />
          </template>
        </div>

        <div v-if="canConfigure">
          <m-btn
            :label="t('newFund')"
            icon="add"
            text
            primary
            no-caps
            data-test="fee-funds-new"
            @click="createFund"
          />
        </div>
      </div>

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
          :disable="!changed && moves.size === 0"
          rounded
          color="primary"
          type="submit"
          data-test="fee-funds-save"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { computed, reactive, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useDialogPluginComponent, useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import type { PaymentFundMove } from '@inscriva/common/entities';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import FinanceFundDialog from '@/components/event/finances/dialogs/FinanceFundDialog.vue';
import FundSelect from '@/components/event/finances/FundSelect.vue';
import { useFinanceFormat } from '@/composables/financeFormat';
import { useGroupLabel } from '@/composables/groupLabel';
import { usePermissions } from '@/composables/permissions';
import { useFinanceStore } from '@/stores/finance-store';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useFeeStore } from '@/stores/fee-store';
import { useFundStore } from '@/stores/fund-store';

const { forGroup = null } = defineProps<{
  /** Only this group's fund; every group's otherwise. */
  forGroup?: string | null;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

const quasar = useQuasar();
const { t, d } = useI18n();
const { can } = usePermissions();
const { money, fundName } = useFinanceFormat();
const groupLabel = useGroupLabel();
const fundStore = useFundStore();
const feeStore = useFeeStore();
const { data: event } = storeToRefs(useEventDetailsStore());

const financeStore = useFinanceStore();
const canConfigure = computed(() =>
  financeStore.canChange('event.finances.configure'),
);
const lockedHint = computed(() =>
  financeStore.settings?.lockedAt
    ? t('lockedSince', {
        date: d(new Date(financeStore.settings.lockedAt), 'date'),
      })
    : undefined,
);
const canAdjust = computed(() => can('event.payments.adjust'));

const groups = computed(() =>
  forGroup ? [forGroup] : (event.value?.countries ?? []),
);
const current = computed(() => fundStore.feeFunds ?? {});
// Only what was picked here: the rest follows the store as it loads.
const chosen = reactive<Record<string, string>>({});
const selected = (group: string) =>
  chosen[group] ?? current.value[group] ?? null;
const changed = computed(() =>
  groups.value.some(
    (g) => chosen[g] !== undefined && chosen[g] !== current.value[g],
  ),
);

interface Holding {
  fundId: string;
  count: number;
  /** Net of refunds, per currency. */
  amounts: Map<string, number>;
}

/** The group's payments in funds other than its chosen one, per fund. */
function holdings(group: string): Holding[] {
  const byFund = new Map<string, Holding>();
  for (const fee of feeStore.registrations ?? []) {
    if (fee.group !== group) {
      continue;
    }
    for (const payment of fee.payments) {
      if (payment.fundId === selected(group)) {
        continue;
      }
      const holding = byFund.get(payment.fundId) ?? {
        fundId: payment.fundId,
        count: 0,
        amounts: new Map<string, number>(),
      };
      holding.count++;
      holding.amounts.set(
        payment.currency,
        (holding.amounts.get(payment.currency) ?? 0) + payment.refundable,
      );
      byFund.set(payment.fundId, holding);
    }
  }

  return [...byFund.values()];
}

function holdingAmount(holding: Holding): string {
  return [...holding.amounts]
    .map(([currency, amount]) => money(amount, currency))
    .join(' + ');
}

const moveKey = (group: string, fundId: string) => `${group}:${fundId}`;
const moves = ref(new Set<string>());

function toggleMove(group: string, fundId: string, on: boolean) {
  const next = new Set(moves.value);
  if (on) {
    next.add(moveKey(group, fundId));
  } else {
    next.delete(moveKey(group, fundId));
  }
  moves.value = next;
}

// A new default suggests moving what the old one collected; a fund that is
// now the target has nothing left to move.
function choose(group: string, fundId: string | null) {
  const from = selected(group);
  if (!fundId || fundId === from) {
    return;
  }
  chosen[group] = fundId;
  toggleMove(group, fundId, false);
  if (from && canAdjust.value) {
    toggleMove(
      group,
      from,
      holdings(group).some((h) => h.fundId === from),
    );
  }
}

/** Creates a fund, chosen right away where it is clear for which group. */
function createFund() {
  const known = new Set(fundStore.activeFunds.map((fund) => fund.id));
  quasar
    .dialog({ component: FinanceFundDialog, componentProps: { add: true } })
    .onDismiss(() => {
      const created = fundStore.activeFunds.find((fund) => !known.has(fund.id));
      const [group] = groups.value;
      if (created && group && groups.value.length === 1) {
        choose(group, created.id);
      }
    });
}

const saving = ref(false);

async function save() {
  const planned: PaymentFundMove[] = [...moves.value].flatMap((key) => {
    const [group = '', fromFundId = ''] = key.split(':');
    const toFundId = selected(group);
    return toFundId && toFundId !== fromFundId
      ? [{ group, fromFundId, toFundId }]
      : [];
  });

  saving.value = true;
  try {
    if (changed.value && canConfigure.value) {
      const feeFunds = Object.fromEntries(
        groups.value.flatMap((g) => {
          const fundId = selected(g);
          return fundId ? [[g, fundId]] : [];
        }),
      );
      await fundStore.updateFeeFunds(feeFunds);
    }
    if (planned.length > 0) {
      await feeStore.moveFunds(planned);
    }
    onDialogOK();
  } catch {
    // Reported by the stores.
  } finally {
    saving.value = false;
  }
}
</script>

<i18n lang="yaml" locale="en">
hint: 'New payments go to the chosen fund. Each one can still go elsewhere.'
fund: 'Fund'
groupTitle: 'Fund for {group}'
newFund: 'New fund'
lockedSince: 'Locked since {date}'
move: 'Move the payment in {fund} ({amount}) to {target} | Move {n} payments in {fund} ({amount}) to {target}'
</i18n>

<i18n lang="yaml" locale="de">
hint: 'Neue Zahlungen gehen an die gewählte Kasse. Jede einzelne kann trotzdem woandershin gehen.'
fund: 'Kasse'
groupTitle: 'Kasse für {group}'
newFund: 'Neue Kasse'
lockedSince: 'Gesperrt seit {date}'
move: 'Die Zahlung in {fund} ({amount}) nach {target} verschieben | {n} Zahlungen in {fund} ({amount}) nach {target} verschieben'
</i18n>

<i18n lang="yaml" locale="fr">
hint: 'Les nouveaux paiements vont dans la caisse choisie. Chacun peut quand même aller ailleurs.'
fund: 'Caisse'
groupTitle: 'Caisse pour {group}'
newFund: 'Nouvelle caisse'
lockedSince: 'Verrouillé depuis le {date}'
move: 'Déplacer le paiement de {fund} ({amount}) vers {target} | Déplacer {n} paiements de {fund} ({amount}) vers {target}'
</i18n>

<i18n lang="yaml" locale="pl">
hint: 'Nowe wpłaty trafiają do wybranej kasy. Każda może jednak trafić gdzie indziej.'
fund: 'Kasa'
groupTitle: 'Kasa: {group}'
newFund: 'Nowa kasa'
lockedSince: 'Zablokowane od {date}'
move: 'Przenieś wpłaty z {fund} do {target} (liczba: {n}, {amount})'
</i18n>

<i18n lang="yaml" locale="cs">
hint: 'Nové platby jdou do zvolené pokladny. Každá může přesto jít jinam.'
fund: 'Pokladna'
groupTitle: 'Pokladna: {group}'
newFund: 'Nová pokladna'
lockedSince: 'Uzamčeno od {date}'
move: 'Přesunout platby z {fund} do {target} (počet: {n}, {amount})'
</i18n>
