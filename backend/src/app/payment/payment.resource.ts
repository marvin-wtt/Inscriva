import type {
  Payment as PaymentData,
  PaymentRefund as PaymentRefundData,
  RegistrationFee,
} from '@inscriva/common/entities';
import {
  paymentBalance,
  amountDueReductions,
  refundableAmount,
} from '@inscriva/common/domain/payment';
import type { PaymentRefund } from '#core/database/models';
import { latestMailBounced } from '#app/paymentRequest/payment-request.bounce';
import { JsonResource } from '#core/resource/JsonResource';
import type {
  PaymentWithRefunds,
  RegistrationFeeData,
} from '#app/payment/payment.service';

export class PaymentResource extends JsonResource<
  PaymentWithRefunds,
  PaymentData
> {
  transform(): PaymentData {
    return {
      id: this.data.id,
      registrationId: this.data.registrationId,
      registrationRef: this.data.registrationRef,
      payerName: this.data.payerName,
      source: this.data.source,
      status: this.data.status,
      amount: this.data.amount,
      currency: this.data.currency,
      method: this.data.method,
      paidOn: this.data.paidOn,
      note: this.data.note,
      fundId: this.data.fundId,
      settlement: this.data.settlement,
      refunds: this.data.refunds.map(refundData),
      refundable: refundableAmount(this.data),
      createdByUserId: this.data.createdByUserId,
      createdAt: this.data.createdAt.toISOString(),
      updatedAt: this.data.updatedAt?.toISOString() ?? null,
    };
  }
}

/** The fixed projection the fees view reads; see `feeRegistrations`. */
export class RegistrationFeeResource extends JsonResource<
  RegistrationFeeData,
  RegistrationFee
> {
  transform(): RegistrationFee {
    const { registration, currency } = this.data;
    const emails = registration.emails ?? [];

    return {
      id: registration.id,
      reference: registration.paymentReference,
      firstName: registration.firstName,
      lastName: registration.lastName,
      email: emails[0] ?? null,
      status: registration.status,
      group: registration.group,
      createdAt: registration.createdAt.toISOString(),
      amountDue: {
        quotedAmount: registration.quotedAmount,
        override: registration.amountDueOverride,
        note: registration.amountDueNote,
        adjustedAt: registration.amountDueAdjustedAt?.toISOString() ?? null,
        reductions: amountDueReductions(registration.payments),
      },
      balance: paymentBalance(registration, currency, registration.payments),
      payments: PaymentResource.collection(registration.payments).transform(),
      requests: registration.paymentRequests.map((request, index, all) => {
        // A bounce counts against the current request, sent since.
        const bounced =
          index === all.length - 1 &&
          latestMailBounced(
            registration.deliveries.filter(
              ({ createdAt }) => createdAt >= request.requestedAt,
            ),
          );

        return {
          id: request.id,
          amount: request.amount,
          askedTotal: request.askedTotal,
          dueOn: request.dueOn,
          requestedAt: request.requestedAt.toISOString(),
          remindedAt: request.remindedAt?.toISOString() ?? null,
          reminderCount: request.reminderCount,
          bounced,
        };
      }),
    };
  }
}

function refundData(refund: PaymentRefund): PaymentRefundData {
  return {
    id: refund.id,
    paymentId: refund.paymentId,
    status: refund.status,
    amount: refund.amount,
    refundedOn: refund.refundedOn,
    reason: refund.reason,
    amountDueReduction: refund.amountDueReduction,
    createdByUserId: refund.createdByUserId,
    createdAt: refund.createdAt.toISOString(),
  };
}
