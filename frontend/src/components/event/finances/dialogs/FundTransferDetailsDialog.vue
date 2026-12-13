<template>
  <!-- A transfer between funds. It stays open: editing opens on top. -->
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title', { label: transfer.label })"
      :subtitle="
        t('route', {
          from: fundName(transfer.fromFundId),
          to: fundName(transfer.toFundId),
        })
      "
      icon="sync_alt"
      no-form
      closable
      @cancel="onDialogCancel"
    >
      <template
        v-if="menu.length > 0"
        #header-actions
      >
        <responsive-menu
          :items="menu"
          :label="t('actions')"
          :title="transfer.label"
        />
      </template>

      <div class="column no-wrap q-gutter-y-sm">
        <finance-hero
          :amount="money(transfer.amount)"
          :caption="t('kind')"
        />

        <q-list>
          <detail-row
            :icon="transfer.transferredOn ? 'task_alt' : 'schedule'"
            :tone="transfer.transferredOn ? 'positive' : 'tertiary'"
            :label="t(bank ? 'bankTransfer' : 'cashHandover')"
            :value="
              transfer.transferredOn
                ? t('transferredOnDate', {
                    date: d(parseLocalDate(transfer.transferredOn), 'date'),
                  })
                : t('toTransfer')
            "
            data-test="transfer-details-status"
          >
            <template
              v-if="
                !transfer.transferredOn && canChange('event.transfers.edit')
              "
              #side
            >
              <m-btn
                :label="t('markTransferred')"
                :loading="marking"
                color="primary"
                text
                rounded
                no-caps
                data-test="transfer-mark-transferred"
                @click="markTransferred"
              />
            </template>
          </detail-row>
          <!-- Where the bank sends it: what goes into online banking. -->
          <detail-row
            v-if="bank && recipientAccount"
            icon="account_balance"
            :label="t('recipientAccount')"
            :value="`${recipientAccount.holder} · ${formatIban(recipientAccount.iban)}`"
            wrap
          />
          <detail-row
            v-if="transfer.note"
            icon="notes"
            :label="t('finance.field.note')"
            :value="transfer.note"
          />
          <detail-row
            v-for="file in transfer.files"
            :key="file.id"
            :icon="file.type === 'application/pdf' ? 'picture_as_pdf' : 'image'"
            tone="primary"
            :label="t('document')"
            :value="file.name"
            clickable
            :href="file.url"
            target="_blank"
            rel="noopener"
          >
            <template #side>
              <q-icon
                name="open_in_new"
                size="20px"
              />
            </template>
          </detail-row>
          <!-- Written when printed, so it can change at any time. -->
          <document-locale-row
            :model-value="transfer.locale"
            :editable="canChange('event.transfers.edit')"
            :loading="relocating"
            @update:model-value="relocate"
          />
        </q-list>
      </div>

      <template #actions>
        <m-btn
          :label="t('print')"
          icon="print"
          rounded
          :text="canChange('event.transfers.edit') && !quasar.screen.lt.sm"
          color="primary"
          data-test="transfer-details-print"
          @click="print(transfer)"
        />
        <m-btn
          v-if="canChange('event.transfers.edit') && !quasar.screen.lt.sm"
          :label="t('edit')"
          icon="edit"
          rounded
          color="primary"
          data-test="transfer-details-edit"
          @click="edit"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { formatIban } from '@inscriva/common/utils';
import { useDialogPluginComponent, useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import type { FundTransfer } from '@inscriva/common/entities';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import ConfirmDialog from '@/components/common/dialogs/ConfirmDialog.vue';
import ResponsiveMenu, {
  type ResponsiveMenuItem,
} from '@/components/common/ResponsiveMenu.vue';
import DetailRow from '@/components/event/finances/DetailRow.vue';
import DocumentLocaleRow from '@/components/event/finances/DocumentLocaleRow.vue';
import FinanceHero from '@/components/event/finances/FinanceHero.vue';
import FundTransferDialog from '@/components/event/finances/dialogs/FundTransferDialog.vue';
import { useFinanceFormat } from '@/composables/financeFormat';
import { useFundTransferSlip } from '@/composables/fundTransferSlip';
import { useFundStore } from '@/stores/fund-store';
import { useFinanceStore } from '@/stores/finance-store';
import { pickFile } from '@/utils/pickFile';
import { formatLocalDate, parseLocalDate } from '@/utils/date';

const { transfer: opened } = defineProps<{
  /** As opened; the dialog then follows the store's copy. */
  transfer: FundTransfer;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent();

const quasar = useQuasar();
const { t, d } = useI18n();
const { canChange } = useFinanceStore();
const { money, fundName } = useFinanceFormat();
const fundStore = useFundStore();
const print = useFundTransferSlip();

const relocating = ref(false);
async function relocate(locale: string) {
  relocating.value = true;
  try {
    await fundStore.updateTransfer(transfer.value.id, { locale });
  } catch {
    // Reported by the store.
  } finally {
    relocating.value = false;
  }
}

const current = computed(
  () => fundStore.transfers?.find((tr) => tr.id === opened.id) ?? null,
);
const transfer = computed(() => current.value ?? opened);

// Deleted, here or by someone else: nothing left to show.
watch(current, (found) => {
  if (found === null) {
    onDialogCancel();
  }
});

const bank = computed(() =>
  fundStore.isBankTransfer(transfer.value.fromFundId, transfer.value.toFundId),
);
const recipientAccount = computed(
  () => fundStore.fundsById.get(transfer.value.toFundId)?.bankAccount ?? null,
);

const marking = ref(false);
async function markTransferred() {
  marking.value = true;
  try {
    await fundStore.markTransferred(
      transfer.value,
      formatLocalDate(new Date()),
    );
  } catch {
    // Reported by the store.
  } finally {
    marking.value = false;
  }
}

function attach() {
  pickFile('transfer-document-input', (file) => {
    fundStore
      .attachTransferDocument(transfer.value, file)
      .catch(() => undefined);
  });
}

function edit() {
  quasar.dialog({
    component: FundTransferDialog,
    componentProps: { transfer: transfer.value },
  });
}

function remove() {
  quasar
    .dialog({
      component: ConfirmDialog,
      componentProps: {
        title: t('deleteTitle', { label: transfer.value.label }),
        message: t('deleteMessage'),
        okLabel: t('finance.action.delete'),
        color: 'negative',
      },
    })
    .onOk(() => {
      fundStore.deleteTransfer(transfer.value.id).catch(() => undefined);
    });
}

// Edit lives here on phones, where the main button is left out.
const menu = computed<ResponsiveMenuItem[]>(() => [
  ...(canChange('event.transfers.edit')
    ? [
        { label: t('edit'), icon: 'edit', onClick: edit },
        { label: t('attach'), icon: 'attach_file', onClick: attach },
      ]
    : []),
  ...(canChange('event.transfers.delete')
    ? [
        {
          label: t('finance.action.delete'),
          icon: 'delete',
          color: 'negative',
          onClick: remove,
        },
      ]
    : []),
]);
</script>

<i18n lang="yaml" locale="en">
attach: 'Attach document'
title: 'Transfer {label}'
route: 'From {from} to {to}'
bankTransfer: 'Bank transfer'
cashHandover: 'Cash handover'
transferredOnDate: 'Transferred on {date}'
toTransfer: 'To transfer'
markTransferred: 'Mark as transferred'
recipientAccount: 'Receiving account'
kind: 'Transfer between funds'
document: 'Document'
actions: 'Actions'
print: 'Print'
edit: 'Edit'
deleteTitle: 'Delete {label}?'
deleteMessage: 'Both funds go back to what they held before. Its documents are deleted with it.'
</i18n>

<i18n lang="yaml" locale="de">
attach: 'Dokument anhängen'
title: 'Umbuchung {label}'
route: 'Von {from} nach {to}'
bankTransfer: 'Überweisung'
cashHandover: 'Barübergabe'
transferredOnDate: 'Umgebucht am {date}'
toTransfer: 'Noch zu überweisen'
markTransferred: 'Als überwiesen markieren'
recipientAccount: 'Empfängerkonto'
kind: 'Umbuchung'
document: 'Dokument'
actions: 'Aktionen'
print: 'Drucken'
edit: 'Bearbeiten'
deleteTitle: '{label} löschen?'
deleteMessage: 'Beide Kassen stehen dann wieder wie vorher. Die Dokumente werden mitgelöscht.'
</i18n>

<i18n lang="yaml" locale="fr">
attach: 'Joindre un document'
title: 'Virement {label}'
route: 'De {from} vers {to}'
bankTransfer: 'Virement bancaire'
cashHandover: 'Remise d’espèces'
transferredOnDate: 'Viré le {date}'
toTransfer: 'À virer'
markTransferred: 'Marquer comme viré'
recipientAccount: 'Compte destinataire'
kind: 'Virement interne'
document: 'Document'
actions: 'Actions'
print: 'Imprimer'
edit: 'Modifier'
deleteTitle: 'Supprimer {label} ?'
deleteMessage: 'Les deux caisses reviennent à leur montant d’avant. Ses documents sont supprimés avec lui.'
</i18n>

<i18n lang="yaml" locale="pl">
attach: 'Dołącz dokument'
title: 'Przeniesienie {label}'
route: 'Z {from} do {to}'
bankTransfer: 'Przelew bankowy'
cashHandover: 'Przekazanie gotówki'
transferredOnDate: 'Przeniesiono {date}'
toTransfer: 'Do przelania'
markTransferred: 'Oznacz jako przelane'
recipientAccount: 'Konto odbiorcy'
kind: 'Przeniesienie między kasami'
document: 'Dokument'
actions: 'Akcje'
print: 'Drukuj'
edit: 'Edytuj'
deleteTitle: 'Usunąć {label}?'
deleteMessage: 'Obie kasy wrócą do stanu sprzed przeniesienia. Jego dokumenty zostaną usunięte.'
</i18n>

<i18n lang="yaml" locale="cs">
attach: 'Přiložit dokument'
title: 'Převod {label}'
route: 'Z {from} do {to}'
bankTransfer: 'Bankovní převod'
cashHandover: 'Předání hotovosti'
transferredOnDate: 'Převedeno {date}'
toTransfer: 'K převodu'
markTransferred: 'Označit jako převedené'
recipientAccount: 'Účet příjemce'
kind: 'Převod mezi pokladnami'
document: 'Dokument'
actions: 'Akce'
print: 'Tisk'
edit: 'Upravit'
deleteTitle: 'Smazat {label}?'
deleteMessage: 'Obě pokladny se vrátí na stav před převodem. Jeho dokumenty se smažou s ním.'
</i18n>
