<template>
  <!-- Where the event's money is kept. -->
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('finance.funds.title')"
      :subtitle="t('subtitle')"
      icon="savings"
      :width="560"
      no-form
      @cancel="onDialogOK"
    >
      <div class="column no-wrap q-gutter-y-md">
        <q-card
          flat
          bordered
          class="rounded-lg overflow-hidden"
        >
          <q-list separator>
            <q-item
              v-for="(fund, index) in active"
              :key="fund.id"
              data-test="fund-item"
            >
              <q-item-section v-if="editingId === fund.id">
                <fund-form
                  :initial-name="fund.name"
                  :initial-kind="fund.kind"
                  :initial-bank-account="fund.bankAccount"
                  :initial-opening="fund.openingBalance"
                  :locales
                  :currency
                  :saving
                  @save="(value) => saveEdit(fund, value)"
                  @cancel="editingId = null"
                />
              </q-item-section>
              <template v-else>
                <q-item-section avatar>
                  <q-icon
                    :name="
                      fund.kind === 'CASH' ? 'payments' : 'account_balance'
                    "
                  />
                </q-item-section>
                <q-item-section>
                  <q-item-label>{{ to(fund.name) }}</q-item-label>
                  <q-item-label caption>
                    {{
                      [
                        fund.bankAccount
                          ? formatIban(fund.bankAccount.iban)
                          : t(fund.kind === 'CASH' ? 'cash' : 'account'),
                        fund.openingBalance > 0
                          ? t('openingCaption', {
                              amount: money(fund.openingBalance),
                            })
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    }}
                  </q-item-label>
                </q-item-section>
                <q-item-section side>
                  <div class="row no-wrap items-center">
                    <m-btn
                      color="on-surface-variant"
                      icon="arrow_upward"
                      flat
                      round
                      size="sm"
                      :disable="index === 0"
                      :aria-label="t('up')"
                      @click="move(index, -1)"
                    />
                    <m-btn
                      color="on-surface-variant"
                      icon="arrow_downward"
                      flat
                      round
                      size="sm"
                      :disable="index === active.length - 1"
                      :aria-label="t('down')"
                      @click="move(index, 1)"
                    />
                    <responsive-menu
                      :items="actionsFor(fund)"
                      :label="t('more')"
                      :title="to(fund.name)"
                      size="sm"
                    />
                  </div>
                </q-item-section>
              </template>
            </q-item>

            <q-item v-if="adding">
              <q-item-section>
                <fund-form
                  :locales
                  :currency
                  :saving
                  @save="create"
                  @cancel="adding = false"
                />
              </q-item-section>
            </q-item>
            <q-item
              v-else
              clickable
              class="text-primary"
              data-test="fund-add"
              @click="startAdding"
            >
              <q-item-section avatar>
                <q-icon name="add" />
              </q-item-section>
              <q-item-section>{{ t('add') }}</q-item-section>
            </q-item>
          </q-list>
        </q-card>

        <!-- Archived funds keep their records; they can come back. -->
        <q-expansion-item
          v-if="archived.length > 0"
          :label="t('archived', archived.length)"
          icon="inventory_2"
          dense
          class="rounded-lg"
        >
          <q-list separator>
            <q-item
              v-for="fund in archived"
              :key="fund.id"
            >
              <q-item-section>{{ to(fund.name) }}</q-item-section>
              <q-item-section side>
                <m-btn
                  :label="t('restore')"
                  color="primary"
                  text
                  rounded
                  size="sm"
                  @click="setArchived(fund, false)"
                />
              </q-item-section>
            </q-item>
          </q-list>
        </q-expansion-item>
      </div>

      <template #actions>
        <m-btn
          :label="t('finance.action.close')"
          color="primary"
          rounded
          @click="onDialogOK"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useDialogPluginComponent, useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import type { FinanceFund } from '@inscriva/common/entities';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import ConfirmDialog from '@/components/common/dialogs/ConfirmDialog.vue';
import ResponsiveMenu, {
  type ResponsiveMenuItem,
} from '@/components/common/ResponsiveMenu.vue';
import FundForm, {
  type FundFormValue,
} from '@/components/event/finances/FundForm.vue';
import { formatIban } from '@inscriva/common/utils';
import { useFinanceFormat } from '@/composables/financeFormat';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useFundStore } from '@/stores/fund-store';

const { editFundId = null, add = false } = defineProps<{
  /** Only to edit this fund, e.g. its missing bank details: closes once saved. */
  editFundId?: string | null;
  /** Only to add a fund: closes once it is there. */
  add?: boolean;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK } = useDialogPluginComponent();

const quasar = useQuasar();
const { t } = useI18n();
const { money, currency } = useFinanceFormat();
const { to } = useObjectTranslation();
const fundStore = useFundStore();
const eventStore = useEventDetailsStore();

const active = computed(() =>
  [...fundStore.activeFunds].sort((a, b) => a.position - b.position),
);
const archived = computed(() =>
  (fundStore.funds ?? []).filter((fund) => fund.archivedAt !== null),
);
const locales = computed(() => eventStore.data?.locales ?? []);

const saving = ref(false);
const adding = ref(add);
const editingId = ref<string | null>(editFundId);

async function run(write: () => Promise<unknown>): Promise<boolean> {
  saving.value = true;
  try {
    await write();
    return true;
  } catch {
    // Reported by the store.
    return false;
  } finally {
    saving.value = false;
  }
}

function startAdding() {
  editingId.value = null;
  adding.value = true;
}

async function create(value: FundFormValue) {
  const ok = await run(() => fundStore.createFund(value));
  if (ok) {
    adding.value = false;
    if (add) {
      onDialogOK();
    }
  }
}

function startEditing(fund: FinanceFund) {
  adding.value = false;
  editingId.value = fund.id;
}

async function saveEdit(fund: FinanceFund, value: FundFormValue) {
  const ok = await run(() => fundStore.updateFund(fund.id, value));
  if (ok) {
    editingId.value = null;
    if (fund.id === editFundId) {
      onDialogOK();
    }
  }
}

function move(index: number, by: number) {
  const ids = active.value.map((fund) => fund.id);
  const [moved] = ids.splice(index, 1);
  if (moved) {
    ids.splice(index + by, 0, moved);
    void fundStore.orderFunds(ids).catch(() => undefined);
  }
}

function setArchived(fund: FinanceFund, value: boolean) {
  void run(() => fundStore.updateFund(fund.id, { archived: value }));
}

function remove(fund: FinanceFund) {
  quasar
    .dialog({
      component: ConfirmDialog,
      componentProps: {
        title: t('deleteTitle', { name: to(fund.name) }),
        message: t('deleteMessage'),
        okLabel: t('finance.action.delete'),
        color: 'negative',
      },
    })
    .onOk(() => {
      void run(() => fundStore.deleteFund(fund.id));
    });
}

// The last active fund stays: every record needs somewhere to go. A fund
// with records can only be archived; the server refuses deleting it.
function actionsFor(fund: FinanceFund): ResponsiveMenuItem[] {
  const last = active.value.length <= 1;
  return [
    { label: t('edit'), icon: 'edit', onClick: () => startEditing(fund) },
    ...(last
      ? []
      : [
          {
            label: t('archive'),
            icon: 'inventory_2',
            onClick: () => setArchived(fund, true),
          },
          {
            label: t('finance.action.delete'),
            icon: 'delete',
            color: 'negative',
            onClick: () => remove(fund),
          },
        ]),
  ];
}
</script>

<i18n lang="yaml" locale="en">
account: 'Account'
cash: 'Cash box'
subtitle: 'Cash boxes and accounts the event’s money is kept in'
openingCaption: 'Opening balance {amount}'
up: 'Move up'
down: 'Move down'
more: 'More'
add: 'Add fund'
edit: 'Edit'
archive: 'Archive'
restore: 'Restore'
archived: 'Archived ({n})'
deleteTitle: 'Delete {name}?'
deleteMessage: 'Only a fund without records can be deleted. One with records can be archived instead.'
</i18n>

<i18n lang="yaml" locale="de">
account: 'Konto'
cash: 'Barkasse'
subtitle: 'Kassen und Konten, in denen das Geld der Veranstaltung liegt'
openingCaption: 'Anfangsbestand {amount}'
up: 'Nach oben'
down: 'Nach unten'
more: 'Mehr'
add: 'Kasse hinzufügen'
edit: 'Bearbeiten'
archive: 'Archivieren'
restore: 'Wiederherstellen'
archived: 'Archiviert ({n})'
deleteTitle: '{name} löschen?'
deleteMessage: 'Nur eine Kasse ohne Einträge lässt sich löschen. Eine mit Einträgen kannst du stattdessen archivieren.'
</i18n>

<i18n lang="yaml" locale="fr">
account: 'Compte'
cash: 'Caisse'
subtitle: 'Caisses et comptes où se trouve l’argent de l’événement'
openingCaption: 'Solde initial {amount}'
up: 'Monter'
down: 'Descendre'
more: 'Plus'
add: 'Ajouter une caisse'
edit: 'Modifier'
archive: 'Archiver'
restore: 'Restaurer'
archived: 'Archivées ({n})'
deleteTitle: 'Supprimer {name} ?'
deleteMessage: 'Seule une caisse sans écritures peut être supprimée. Une caisse avec écritures peut être archivée.'
</i18n>

<i18n lang="yaml" locale="pl">
account: 'Konto'
cash: 'Kasa gotówkowa'
subtitle: 'Kasy i konta, na których są pieniądze wydarzenia'
openingCaption: 'Saldo początkowe {amount}'
up: 'W górę'
down: 'W dół'
more: 'Więcej'
add: 'Dodaj kasę'
edit: 'Edytuj'
archive: 'Archiwizuj'
restore: 'Przywróć'
archived: 'Zarchiwizowane ({n})'
deleteTitle: 'Usunąć {name}?'
deleteMessage: 'Usunąć można tylko kasę bez wpisów. Kasę z wpisami można zarchiwizować.'
</i18n>

<i18n lang="yaml" locale="cs">
account: 'Účet'
cash: 'Hotovostní pokladna'
subtitle: 'Pokladny a účty, kde jsou peníze akce'
openingCaption: 'Počáteční stav {amount}'
up: 'Nahoru'
down: 'Dolů'
more: 'Více'
add: 'Přidat pokladnu'
edit: 'Upravit'
archive: 'Archivovat'
restore: 'Obnovit'
archived: 'Archivované ({n})'
deleteTitle: 'Smazat {name}?'
deleteMessage: 'Smazat lze jen pokladnu bez záznamů. Pokladnu se záznamy lze archivovat.'
</i18n>
