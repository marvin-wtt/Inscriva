import { defineStore } from 'pinia';
import { computed, watch } from 'vue';
import { useAPIService } from '@/services/APIService';
import {
  useCollection,
  useResource,
  useRouteKey,
} from '@/composables/resource';
import { replaceById } from '@/utils/collection';
import {
  MAX_BULK_PAYMENT_REQUESTS,
  type PaymentRequestSkipReason,
} from '@inscriva/common/entities';
import type {
  AmountDueUpdateData,
  Payment,
  PaymentCreateData,
  PaymentCreateQuery,
  PaymentRefundCreateData,
  PaymentFundMove,
  PaymentUpdateData,
  PaymentCollection,
  PaymentCollectionUpdateData,
  PaymentRequestCreateData,
  PaymentRequestResult,
  RegistrationFee,
} from '@inscriva/common/entities';

/**
 * Registration fees: each registration's balance and ledger, live by
 * registration id, and the payments of deleted registrations beside them.
 * Read through its own projection, so a treasurer without registration
 * access can work on it (architecture/payments.md).
 */
export const useFeeStore = defineStore('fee', () => {
  const api = useAPIService();
  const key = useRouteKey('eventId');

  const registrations = useCollection<RegistrationFee>({
    name: 'fee',
    key,
    fetch: (eventId) => api.fetchRegistrationFees(eventId),
    realtime: {
      resource: 'registration_fee',
      fetchOne: (eventId, id) => api.fetchRegistrationFee(eventId, id),
    },
  });

  const orphaned = useResource<Payment[]>({
    name: 'fee',
    key,
    fetch: (eventId) => api.fetchOrphanedPayments(eventId),
  });

  // How the event asks for payment: loaded where it is shown.
  const collection = useResource<PaymentCollection>({
    name: 'fee',
    key,
    fetch: (eventId) => api.fetchPaymentCollection(eventId),
  });

  const byId = computed(
    () => new Map((registrations.data.value ?? []).map((fee) => [fee.id, fee])),
  );

  // A deleted registration leaves its payments behind, settled.
  watch(registrations.data, (next, prev) => {
    if (prev === undefined || orphaned.data.value === undefined) {
      return;
    }
    const remaining = new Set((next ?? []).map((fee) => fee.id));
    if (prev.some((fee) => !remaining.has(fee.id))) {
      void orphaned.reload();
    }
  });

  function fetchData() {
    return Promise.all([registrations.load(), orphaned.load()]);
  }

  function recordPayment(
    registrationId: string,
    data: PaymentCreateData,
    query?: PaymentCreateQuery,
  ): Promise<RegistrationFee> {
    return registrations.mutate(
      'record',
      (eventId) => api.recordPayment(eventId, registrationId, data, query),
      { apply: replaceById, feedback: 'result' },
    );
  }

  function updateAmountDue(
    registrationId: string,
    data: AmountDueUpdateData,
  ): Promise<RegistrationFee> {
    return registrations.mutate(
      'amountDue',
      (eventId) => api.updateAmountDue(eventId, registrationId, data),
      { apply: replaceById, feedback: 'result' },
    );
  }

  /**
   * A write to one payment, then the registration it belongs to read again:
   * its balance changed with it. A deleted registration's payment updates
   * the orphaned list instead.
   */
  async function onPayment(
    operation: string,
    payment: Payment,
    write: (eventId: string) => Promise<unknown>,
    feedback: 'error' | 'result' = 'result',
  ): Promise<void> {
    const registrationId = payment.registrationId;
    if (registrationId) {
      await registrations.mutate(
        operation,
        async (eventId) => {
          await write(eventId);
          return api.fetchRegistrationFee(eventId, registrationId);
        },
        { apply: replaceById, feedback, multiWrite: true },
      );
      return;
    }

    await orphaned.mutate(operation, write, { reload: true, feedback });
  }

  function updatePayment(payment: Payment, data: PaymentUpdateData) {
    return onPayment(
      'updatePayment',
      payment,
      (eventId) => api.updatePayment(eventId, payment.id, data),
      'error',
    );
  }

  /** Many registrations change at once: the whole ledger is read again. */
  function moveFunds(moves: PaymentFundMove[]) {
    return registrations.mutate(
      'moveFunds',
      (eventId) => api.movePaymentFunds(eventId, { moves }),
      { reload: true, feedback: 'result', multiWrite: true },
    );
  }

  function deletePayment(payment: Payment) {
    return onPayment('deletePayment', payment, (eventId) =>
      api.deletePayment(eventId, payment.id),
    );
  }

  function refundPayment(payment: Payment, data: PaymentRefundCreateData) {
    return onPayment('refund', payment, (eventId) =>
      api.refundPayment(eventId, payment.id, data),
    );
  }

  function deleteRefund(payment: Payment, refundId: string) {
    return onPayment('deleteRefund', payment, (eventId) =>
      api.deletePaymentRefund(eventId, payment.id, refundId),
    );
  }

  // Funds and other managers change it without a live update, so it is read
  // again wherever it is shown.
  function fetchCollection() {
    collection.invalidate();
    return collection.load();
  }

  function updateCollection(data: PaymentCollectionUpdateData) {
    return collection.mutate(
      'updateCollection',
      (eventId) => api.updatePaymentCollection(eventId, data),
      { apply: (_, result) => result, feedback: 'result' },
    );
  }

  /**
   * Asks any number of registrations, in as many calls as the server's limit
   * needs. Once some were mailed, a failing call only marks the rest as failed:
   * the result must still say who was asked.
   */
  async function requestInBatches(
    eventId: string,
    { registrationIds, ...data }: PaymentRequestCreateData,
  ): Promise<PaymentRequestResult> {
    const result: PaymentRequestResult = { requested: [], skipped: [] };
    for (
      let start = 0;
      start < registrationIds.length;
      start += MAX_BULK_PAYMENT_REQUESTS
    ) {
      try {
        const batch = await api.requestPayment(eventId, {
          ...data,
          registrationIds: registrationIds.slice(
            start,
            start + MAX_BULK_PAYMENT_REQUESTS,
          ),
        });
        result.requested.push(...batch.requested);
        result.skipped.push(...batch.skipped);
      } catch (error) {
        if (start === 0) {
          throw error;
        }
        const reason: PaymentRequestSkipReason = 'FAILED';
        result.skipped.push(
          ...registrationIds
            .slice(start)
            .map((registrationId) => ({ registrationId, reason })),
        );
        break;
      }
    }

    return result;
  }

  /** Many registrations may change: the ledger is read again. */
  function requestPayment(
    data: PaymentRequestCreateData,
  ): Promise<PaymentRequestResult> {
    return registrations.mutate(
      'requestPayment',
      (eventId) => requestInBatches(eventId, data),
      { reload: true, multiWrite: true },
    );
  }

  function sendReminder(registrationId: string): Promise<RegistrationFee> {
    return registrations.mutate(
      'sendReminder',
      async (eventId) => {
        await api.sendPaymentReminder(eventId, registrationId);
        return api.fetchRegistrationFee(eventId, registrationId);
      },
      { apply: replaceById, feedback: 'result' },
    );
  }

  function resendRequest(registrationId: string): Promise<RegistrationFee> {
    return registrations.mutate(
      'resendRequest',
      async (eventId) => {
        await api.resendPaymentRequest(eventId, registrationId);
        return api.fetchRegistrationFee(eventId, registrationId);
      },
      { apply: replaceById, feedback: 'result' },
    );
  }

  function changeDueDate(
    registrationId: string,
    dueOn: string,
  ): Promise<RegistrationFee> {
    return registrations.mutate(
      'changeDueDate',
      async (eventId) => {
        await api.updatePaymentDueDate(eventId, registrationId, dueOn);
        return api.fetchRegistrationFee(eventId, registrationId);
      },
      { apply: replaceById, feedback: 'result' },
    );
  }

  return {
    collection: collection.data,
    collectionLoading: collection.isLoading,
    collectionError: collection.error,
    fetchCollection,
    reloadCollection: collection.reload,
    updateCollection,
    requestPayment,
    sendReminder,
    resendRequest,
    changeDueDate,
    registrations: registrations.data,
    orphanedPayments: orphaned.data,
    byId,
    isLoading: registrations.isLoading,
    error: registrations.error,
    fetchData,
    recordPayment,
    updateAmountDue,
    updatePayment,
    moveFunds,
    deletePayment,
    refundPayment,
    deleteRefund,
  };
});
