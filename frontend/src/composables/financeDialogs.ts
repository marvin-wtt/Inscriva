import { useQuasar } from 'quasar';
import type {
  Expense,
  FinanceCategoryKind,
  FundTransfer,
  Income,
  Payout,
} from '@inscriva/common/entities';
import ExpenseCaptureDialog, {
  type ExpensePrefill,
} from '@/components/event/finances/dialogs/ExpenseCaptureDialog.vue';
import ExpenseDetailsDialog from '@/components/event/finances/dialogs/ExpenseDetailsDialog.vue';
import PartyLinkDialog from '@/components/event/finances/dialogs/PartyLinkDialog.vue';
import PayoutDetailsDialog from '@/components/event/finances/dialogs/PayoutDetailsDialog.vue';
import FinanceCategoryDialog from '@/components/event/finances/dialogs/FinanceCategoryDialog.vue';
import FinanceSettingsDialog from '@/components/event/finances/dialogs/FinanceSettingsDialog.vue';
import IncomeDetailsDialog from '@/components/event/finances/dialogs/IncomeDetailsDialog.vue';
import IncomeDialog from '@/components/event/finances/dialogs/IncomeDialog.vue';
import FinanceFundDialog from '@/components/event/finances/dialogs/FinanceFundDialog.vue';
import FundTransferDialog, {
  type FundSettlement,
} from '@/components/event/finances/dialogs/FundTransferDialog.vue';
import FundTransferDetailsDialog from '@/components/event/finances/dialogs/FundTransferDetailsDialog.vue';

/**
 * The finance tabs' entry dialogs. The details dialogs stay open through
 * their actions (`expenseActions`, `payoutActions`), which open on top.
 */
export function useFinanceDialogs() {
  const quasar = useQuasar();

  // No arguments: it is bound straight to click handlers, which would pass
  // their event along. A prefilled capture is `captureFrom`.
  function capture() {
    quasar.dialog({ component: ExpenseCaptureDialog });
  }

  function captureFrom(prefill: ExpensePrefill) {
    quasar.dialog({
      component: ExpenseCaptureDialog,
      componentProps: { prefill },
    });
  }

  function expenseDetails(expense: Expense) {
    quasar.dialog({
      component: ExpenseDetailsDialog,
      componentProps: { expense },
    });
  }

  function payoutDetails(payout: Payout) {
    quasar.dialog({
      component: PayoutDetailsDialog,
      componentProps: { payout },
    });
  }

  function linkParty(name: string, suggested: string | null) {
    quasar.dialog({
      component: PartyLinkDialog,
      componentProps: { name, suggested },
    });
  }

  function categories(kind: FinanceCategoryKind = 'EXPENSE') {
    quasar.dialog({
      component: FinanceCategoryDialog,
      componentProps: { kind },
    });
  }

  function income() {
    quasar.dialog({ component: IncomeDialog });
  }

  function incomeDetails(income: Income) {
    quasar.dialog({
      component: IncomeDetailsDialog,
      componentProps: { income },
    });
  }

  function funds() {
    quasar.dialog({ component: FinanceFundDialog });
  }

  /**
   * A transfer from a fund's card; `toZero` fills in its whole balance. Its
   * details open after: printing the slip is the next step.
   */
  function fundTransfer(settle: FundSettlement) {
    quasar
      .dialog({ component: FundTransferDialog, componentProps: { settle } })
      .onOk((created: FundTransfer) => transferDetails(created));
  }

  function transferDetails(transfer: FundTransfer) {
    quasar.dialog({
      component: FundTransferDetailsDialog,
      componentProps: { transfer },
    });
  }

  function settings() {
    quasar.dialog({ component: FinanceSettingsDialog });
  }

  return {
    capture,
    captureFrom,
    expenseDetails,
    payoutDetails,
    linkParty,
    categories,
    income,
    incomeDetails,
    funds,
    fundTransfer,
    transferDetails,
    settings,
  };
}
