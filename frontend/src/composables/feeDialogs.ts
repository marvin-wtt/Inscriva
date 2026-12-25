import { useQuasar } from 'quasar';
import type { Payment, RegistrationFee } from '@inscriva/common/entities';
import RegistrationFeeDialog from '@/components/event/finances/fees/dialogs/RegistrationFeeDialog.vue';
import RecordPaymentDialog from '@/components/event/finances/fees/dialogs/RecordPaymentDialog.vue';
import RefundPaymentDialog from '@/components/event/finances/fees/dialogs/RefundPaymentDialog.vue';
import AmountDueDialog from '@/components/event/finances/fees/dialogs/AmountDueDialog.vue';
import PaymentFundDialog from '@/components/event/finances/fees/dialogs/PaymentFundDialog.vue';
import FeeFundsDialog from '@/components/event/finances/fees/dialogs/FeeFundsDialog.vue';
import RequestPaymentDialog from '@/components/event/finances/fees/dialogs/RequestPaymentDialog.vue';
import PaymentDueDateDialog from '@/components/event/finances/fees/dialogs/PaymentDueDateDialog.vue';
import { useI18n } from 'vue-i18n';
import { requestedOpen } from '@inscriva/common/domain/payment';
import { useFeeStore } from '@/stores/fee-store';
import { useFinanceFormat } from '@/composables/financeFormat';
import { useMessageTemplateService } from '@/services/MessageTemplateService';
import { usePaymentService } from '@/services/PaymentService';
import { copyPending } from '@/utils/clipboard';
import { usePermissions } from '@/composables/permissions';
import { useFinanceStore } from '@/stores/finance-store';
import { useRouteKey } from '@/composables/routeKey';
import { hasTemplateForTrigger } from '@/utils/messageTemplates';

/** The fees view's dialogs; the details dialog opens the others on top. */
export function useFeeDialogs() {
  const quasar = useQuasar();
  const messageTemplateService = useMessageTemplateService();
  const paymentService = usePaymentService();
  const { can } = usePermissions();
  const financeStore = useFinanceStore();
  const eventKey = useRouteKey('eventId');
  const { t } = useI18n();
  const { money } = useFinanceFormat();
  const feeStore = useFeeStore();

  function details(fee: RegistrationFee) {
    quasar.dialog({
      component: RegistrationFeeDialog,
      componentProps: { fee },
    });
  }

  async function record(fee: RegistrationFee) {
    quasar.dialog({
      component: RecordPaymentDialog,
      componentProps: { fee, hasTemplate: await hasPaymentTemplate(fee) },
    });
  }

  // The treasurer can't read templates: unknown, so the choice is offered.
  async function hasPaymentTemplate(fee: RegistrationFee): Promise<boolean> {
    const eventId = eventKey();
    if (!eventId || !can('event.message_templates.view')) {
      return true;
    }
    const templates = await messageTemplateService
      .fetchMessageTemplates(eventId)
      .catch(() => null);

    return hasTemplateForTrigger(templates, 'payment_received', fee.group);
  }

  function refund(payment: Payment, fee?: RegistrationFee) {
    quasar.dialog({
      component: RefundPaymentDialog,
      componentProps: { payment, fee },
    });
  }

  /** From the fee: its refundable payments to pick from. */
  function refundFee(fee: RegistrationFee) {
    quasar.dialog({ component: RefundPaymentDialog, componentProps: { fee } });
  }

  function amountDue(fee: RegistrationFee) {
    quasar.dialog({ component: AmountDueDialog, componentProps: { fee } });
  }

  function paymentFund(payment: Payment) {
    quasar.dialog({
      component: PaymentFundDialog,
      componentProps: { payment },
    });
  }

  /** Where each group's fees go, and moving what is already recorded. */
  function feeFunds() {
    quasar.dialog({ component: FeeFundsDialog });
  }

  /** Only with funds to choose from, and a right to change either part. */
  function canChangeFeeFunds(hasChoice: boolean) {
    return (
      hasChoice &&
      (financeStore.canChange('event.finances.configure') ||
        can('event.payments.adjust'))
    );
  }

  /** Asks one registration to pay, or every one of a list (`bulk`). */
  function request(fees: RegistrationFee[], bulk = false) {
    quasar.dialog({
      component: RequestPaymentDialog,
      componentProps: { fees, bulk },
    });
  }

  function dueDate(fee: RegistrationFee) {
    quasar.dialog({ component: PaymentDueDateDialog, componentProps: { fee } });
  }

  function remind(fee: RegistrationFee) {
    confirmMail(fee, 'remind', () => feeStore.sendReminder(fee.id));
  }

  /** The current request once more, e.g. to a corrected address. */
  function resend(fee: RegistrationFee) {
    confirmMail(fee, 'resend', () => feeStore.resendRequest(fee.id));
  }

  /** To pass the payment page on another way than by mail. */
  async function copyLink(fee: RegistrationFee) {
    const eventId = eventKey();
    if (!eventId) {
      return;
    }
    try {
      await copyPending(paymentService.fetchPaymentLink(eventId, fee.id));
      quasar.notify({
        type: 'positive',
        message: t('finance.fee.request.linkCopied'),
      });
    } catch {
      quasar.notify({
        type: 'negative',
        message: t('finance.fee.request.linkFailed'),
      });
    }
  }

  function confirmMail(
    fee: RegistrationFee,
    kind: 'remind' | 'resend',
    send: () => Promise<unknown>,
  ) {
    const open = requestedOpen(fee.requests, fee.balance);
    quasar
      .dialog({
        title: t(`finance.fee.request.${kind}Title`),
        message: t(`finance.fee.request.${kind}Message`, {
          amount: money(open, fee.balance.currency),
        }),
        ok: {
          label: t('finance.fee.request.send'),
          color: 'primary',
          rounded: true,
        },
        cancel: {
          label: t('finance.action.cancel'),
          color: 'primary',
          flat: true,
          rounded: true,
        },
      })
      .onOk(() => {
        void send().catch(() => undefined);
      });
  }

  return {
    request,
    dueDate,
    remind,
    resend,
    copyLink,
    details,
    record,
    refund,
    refundFee,
    amountDue,
    paymentFund,
    feeFunds,
    canChangeFeeFunds,
  };
}
