import { useQuasar } from 'quasar';
import type { Payment, RegistrationFee } from '@inscriva/common/entities';
import RegistrationFeeDialog from '@/components/event/finances/fees/dialogs/RegistrationFeeDialog.vue';
import RecordPaymentDialog from '@/components/event/finances/fees/dialogs/RecordPaymentDialog.vue';
import RefundPaymentDialog from '@/components/event/finances/fees/dialogs/RefundPaymentDialog.vue';
import AmountDueDialog from '@/components/event/finances/fees/dialogs/AmountDueDialog.vue';
import PaymentFundDialog from '@/components/event/finances/fees/dialogs/PaymentFundDialog.vue';
import FeeFundsDialog from '@/components/event/finances/fees/dialogs/FeeFundsDialog.vue';
import { useMessageTemplateService } from '@/services/MessageTemplateService';
import { usePermissions } from '@/composables/permissions';
import { useFinanceStore } from '@/stores/finance-store';
import { useRouteKey } from '@/composables/routeKey';
import { hasTemplateForTrigger } from '@/utils/messageTemplates';

/** The fees view's dialogs; the details dialog opens the others on top. */
export function useFeeDialogs() {
  const quasar = useQuasar();
  const messageTemplateService = useMessageTemplateService();
  const { can } = usePermissions();
  const financeStore = useFinanceStore();
  const eventKey = useRouteKey('eventId');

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

  return {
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
