import type {
  AmountDueUpdateData,
  Payment,
  PaymentCreateData,
  PaymentCreateQuery,
  PaymentRefundCreateData,
  PaymentFundMoveData,
  PaymentUpdateData,
  PaymentCollection,
  PaymentCollectionUpdateData,
  PaymentPage,
  PaymentRequestCreateData,
  PaymentRequestResult,
  RegistrationFee,
} from '@inscriva/common/entities';
import { api } from '@/services/api';

export function usePaymentService() {
  async function fetchRegistrationFees(
    eventId: string,
  ): Promise<RegistrationFee[]> {
    const response = await api.get(`events/${eventId}/payments/registrations/`);

    return response?.data?.data;
  }

  async function fetchRegistrationFee(
    eventId: string,
    registrationId: string,
  ): Promise<RegistrationFee> {
    const response = await api.get(
      `events/${eventId}/payments/registrations/${registrationId}/`,
    );

    return response?.data?.data;
  }

  async function fetchOrphanedPayments(eventId: string): Promise<Payment[]> {
    const response = await api.get(`events/${eventId}/payments/orphaned/`);

    return response?.data?.data;
  }

  async function recordPayment(
    eventId: string,
    registrationId: string,
    data: PaymentCreateData,
    query?: PaymentCreateQuery,
  ): Promise<RegistrationFee> {
    const response = await api.post(
      `events/${eventId}/payments/registrations/${registrationId}/`,
      data,
      { params: query },
    );

    return response?.data?.data;
  }

  async function updateAmountDue(
    eventId: string,
    registrationId: string,
    data: AmountDueUpdateData,
  ): Promise<RegistrationFee> {
    const response = await api.put(
      `events/${eventId}/payments/registrations/${registrationId}/amount-due/`,
      data,
    );

    return response?.data?.data;
  }

  async function movePaymentFunds(
    eventId: string,
    data: PaymentFundMoveData,
  ): Promise<void> {
    await api.post(`events/${eventId}/payments/move-funds`, data);
  }

  async function updatePayment(
    eventId: string,
    paymentId: string,
    data: PaymentUpdateData,
  ): Promise<Payment> {
    const response = await api.patch(
      `events/${eventId}/payments/${paymentId}/`,
      data,
    );

    return response?.data?.data;
  }

  async function deletePayment(
    eventId: string,
    paymentId: string,
  ): Promise<void> {
    await api.delete(`events/${eventId}/payments/${paymentId}/`);
  }

  async function refundPayment(
    eventId: string,
    paymentId: string,
    data: PaymentRefundCreateData,
  ): Promise<Payment> {
    const response = await api.post(
      `events/${eventId}/payments/${paymentId}/refunds/`,
      data,
    );

    return response?.data?.data;
  }

  async function deletePaymentRefund(
    eventId: string,
    paymentId: string,
    refundId: string,
  ): Promise<Payment> {
    const response = await api.delete(
      `events/${eventId}/payments/${paymentId}/refunds/${refundId}/`,
    );

    return response?.data?.data;
  }

  async function fetchPaymentCollection(
    eventId: string,
  ): Promise<PaymentCollection> {
    const response = await api.get(
      `events/${eventId}/payment-requests/collection/`,
    );

    return response?.data?.data;
  }

  async function updatePaymentCollection(
    eventId: string,
    data: PaymentCollectionUpdateData,
  ): Promise<PaymentCollection> {
    const response = await api.patch(
      `events/${eventId}/payment-requests/collection/`,
      data,
    );

    return response?.data?.data;
  }

  async function requestPayment(
    eventId: string,
    data: PaymentRequestCreateData,
  ): Promise<PaymentRequestResult> {
    const response = await api.post(
      `events/${eventId}/payment-requests/`,
      data,
    );

    return response?.data?.data;
  }

  async function sendPaymentReminder(
    eventId: string,
    registrationId: string,
  ): Promise<void> {
    await api.post(
      `events/${eventId}/payment-requests/registrations/${registrationId}/reminders/`,
    );
  }

  /** Mails the current request once more; it stays as it is. */
  async function resendPaymentRequest(
    eventId: string,
    registrationId: string,
  ): Promise<void> {
    await api.post(
      `events/${eventId}/payment-requests/registrations/${registrationId}/resend/`,
    );
  }

  /** The open request's payment link. */
  async function fetchPaymentLink(
    eventId: string,
    registrationId: string,
  ): Promise<string> {
    const response = await api.get(
      `events/${eventId}/payment-requests/registrations/${registrationId}/link/`,
    );

    return response?.data?.data?.url;
  }

  async function updatePaymentDueDate(
    eventId: string,
    registrationId: string,
    dueOn: string,
  ): Promise<void> {
    await api.put(
      `events/${eventId}/payment-requests/registrations/${registrationId}/due-date/`,
      { dueOn },
    );
  }

  /** What a payment link shows; needs no account. */
  async function fetchPaymentPage(token: string): Promise<PaymentPage> {
    const response = await api.get(
      `payment-pages/${encodeURIComponent(token)}/`,
    );

    return response?.data?.data;
  }

  return {
    fetchPaymentPage,
    fetchPaymentCollection,
    updatePaymentCollection,
    requestPayment,
    sendPaymentReminder,
    resendPaymentRequest,
    fetchPaymentLink,
    updatePaymentDueDate,
    fetchRegistrationFees,
    fetchRegistrationFee,
    fetchOrphanedPayments,
    recordPayment,
    updateAmountDue,
    updatePayment,
    movePaymentFunds,
    deletePayment,
    refundPayment,
    deletePaymentRefund,
  };
}
