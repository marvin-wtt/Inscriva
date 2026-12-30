import httpStatus from 'http-status';
import { inject, injectable } from 'inversify';
import { and } from '@prisma/orm-postgres/orm-client';
import type { Payment, PaymentRefund } from '#generated/prisma/client';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import ApiError from '#core/router/ApiError';
import { FinanceFundService } from '#app/financeFund/finance-fund.service';
import { AuditService } from '#app/audit/audit.service';
import { paymentAuditEntry } from '#app/payment/payment.audit';
import { PaymentReceivedMessage } from '#app/registration/messages/payment-received.mail';
import { PAYMENT_REQUEST_TRIGGERS } from '#app/paymentRequest/payment-request.triggers';
import {
  paymentBalance,
  refundableAmount,
  refundedAmount,
} from '@inscriva/common/domain/payment';
import {
  PAYMENT_SETTLEMENT_REQUIRED,
  type AmountDueUpdateData,
  type PaymentCreateData,
  type PaymentCreateQuery,
  type PaymentRefundCreateData,
  type PaymentSettlement,
  type PaymentFundMove,
  type PaymentUpdateData,
} from '@inscriva/common/entities';

const payments = () =>
  models().Payment.include('refunds', (refunds) =>
    refunds.orderBy([
      (refund) => refund.refundedOn.asc(),
      (refund) => refund.id.asc(),
    ]),
  );

export type PaymentWithRefunds = Payment & { refunds: PaymentRefund[] };

/**
 * What the fees view reads of a registration: an allowlist, never the
 * answers (architecture/payments.md, "Treasurer's view").
 */
const feeRegistrations = () =>
  models()
    .Registration.select(
      'id',
      'eventId',
      'firstName',
      'lastName',
      'emails',
      'status',
      'group',
      'createdAt',
      'quotedAmount',
      'currency',
      'amountDueOverride',
      'amountDueNote',
      'amountDueAdjustedAt',
      'paymentReference',
    )
    .include('payments', (rows) =>
      rows
        .include('refunds', (refunds) =>
          refunds.orderBy([
            (refund) => refund.refundedOn.asc(),
            (refund) => refund.id.asc(),
          ]),
        )
        .orderBy([
          (payment) => payment.paidOn.asc(),
          (payment) => payment.id.asc(),
        ]),
    )
    .include('paymentRequests', (requests) =>
      requests.orderBy([
        (request) => request.requestedAt.asc(),
        (request) => request.id.asc(),
      ]),
    )
    // The mails about requests, newest first, for whether the latest bounced.
    .include('deliveries', (deliveries) =>
      deliveries
        .select('batchId', 'createdAt', 'bouncedAt')
        .where((delivery) =>
          delivery.template.some((template) =>
            template.trigger.in(PAYMENT_REQUEST_TRIGGERS),
          ),
        )
        .orderBy((delivery) => delivery.createdAt.desc()),
    );

export type FeeRegistration = Awaited<
  ReturnType<ReturnType<typeof feeRegistrations>['all']>
>[number];

/** A registration with the event values its fee needs. */
export interface RegistrationFeeData {
  /** The registration's, so it binds like any model. */
  id: string;
  registration: FeeRegistration;
  currency: string;
}

export type FeeExportPayment = PaymentWithRefunds & {
  registration: { paymentReference: string } | null;
};

/** Years payer names of deleted registrations are kept (HGB § 257, AO § 147). */
export const DEFAULT_RECORD_RETENTION_YEARS = 10;

@injectable()
export class PaymentService {
  constructor(
    @inject(AuditService) private readonly audit: AuditService,
    @inject(FinanceFundService)
    private readonly fundService: FinanceFundService,
  ) {}

  async queryRegistrationFees(event: {
    id: string;
    currency: string;
  }): Promise<RegistrationFeeData[]> {
    const registrations = await feeRegistrations()
      .where({ eventId: event.id })
      .orderBy([
        (registration) => registration.createdAt.asc(),
        (registration) => registration.id.asc(),
      ])
      .all();

    return registrations.map((registration) => ({
      id: registration.id,
      registration,
      currency: registration.currency ?? event.currency,
    }));
  }

  /** Payments whose registration is gone, kept as the accounting record. */
  async queryOrphanedPayments(eventId: string) {
    return payments()
      .where({ eventId, registrationId: null })
      .orderBy([
        (payment) => payment.paidOn.asc(),
        (payment) => payment.id.asc(),
      ])
      .all();
  }

  async getRegistrationFee(
    event: { id: string; currency: string },
    registrationId: string,
  ): Promise<RegistrationFeeData | null> {
    const registration = await feeRegistrations()
      .where({ id: registrationId, eventId: event.id })
      .first();

    return registration
      ? {
          id: registration.id,
          registration,
          currency: registration.currency ?? event.currency,
        }
      : null;
  }

  async getPaymentById(eventId: string, id: string) {
    return payments().where({ id, eventId }).first();
  }

  /**
   * Mails the registration its "payment received" template unless
   * `suppressMessage`: a manager may skip it, a provider never sets it.
   */
  async recordPayment(
    fee: RegistrationFeeData,
    data: PaymentCreateData,
    createdByUserId: string,
    { suppressMessage = false }: PaymentCreateQuery = {},
  ) {
    const { registration } = fee;

    const payment = await ormTransaction(async () => {
      const fundId = data.fundId
        ? await this.fundService.resolveFund(registration.eventId, data.fundId)
        : await this.fundService.feeFundId(
            registration.eventId,
            registration.group,
          );
      const payment = await models().Payment.create({
        eventId: registration.eventId,
        registrationId: registration.id,
        registrationRef: registration.id,
        payerName: payerName(registration),
        amount: data.amount,
        currency: fee.currency,
        method: data.method,
        paidOn: data.paidOn,
        note: data.note ?? null,
        fundId,
        createdByUserId,
      });

      await this.audit.record(
        paymentAuditEntry(auditSubject(payment), 'payment_recorded', {
          amount: payment.amount,
          method: payment.method,
          paidOn: payment.paidOn,
        }),
      );

      return payment;
    });

    if (!suppressMessage) {
      await this.notifyPaymentReceived(payment);
    }

    return payment;
  }

  private async notifyPaymentReceived(payment: Payment): Promise<void> {
    const registration = found(
      await models()
        .Registration.where({ id: payment.registrationRef })
        .include('event')
        .include('payments', (rows) => rows.include('refunds'))
        .first(),
    );
    const { event, payments: received, ...rest } = registration;
    const balance = paymentBalance(registration, payment.currency, received);

    await PaymentReceivedMessage.enqueueFor(event, rest, {
      payment: {
        amount: payment.amount,
        currency: payment.currency,
        paidOn: payment.paidOn,
        outstanding: balance.outstanding,
      },
    });
  }

  async updatePayment(payment: PaymentWithRefunds, data: PaymentUpdateData) {
    return ormTransaction(async () => {
      if (data.fundId && data.fundId !== payment.fundId) {
        await this.fundService.assertAssignable(payment.eventId, data.fundId);
      }
      const updated = found(
        await payments().where({ id: payment.id }).updateFirst({
          paidOn: data.paidOn,
          note: data.note,
          fundId: data.fundId,
        }),
      );

      if (
        updated.paidOn !== payment.paidOn ||
        updated.fundId !== payment.fundId
      ) {
        await this.audit.record(
          paymentAuditEntry(auditSubject(payment), 'payment_updated', {
            amount: payment.amount,
            paidOn: updated.paidOn,
          }),
        );
      }

      return updated;
    });
  }

  /**
   * Each group's payments in one fund moved to another, with their refunds.
   * Only those named: a payment put elsewhere on purpose stays. Returns the
   * registrations touched.
   */
  async movePaymentFunds(eventId: string, moves: readonly PaymentFundMove[]) {
    return ormTransaction(async () => {
      const registrationIds = new Set<string>();
      for (const move of moves) {
        if (move.fromFundId === move.toFundId) {
          continue;
        }
        await this.fundService.assertAssignable(eventId, move.toFundId);
        const moved = await models()
          .Payment.where({ eventId, fundId: move.fromFundId })
          .where((payment) => payment.registration.some({ group: move.group }))
          .all();
        if (moved.length === 0) {
          continue;
        }
        await models()
          .Payment.where((payment) => payment.id.in(moved.map((p) => p.id)))
          .updateAndCount({ fundId: move.toFundId });
        for (const payment of moved) {
          if (payment.registrationId) {
            registrationIds.add(payment.registrationId);
          }
          await this.audit.record(
            paymentAuditEntry(auditSubject(payment), 'payment_updated', {
              amount: payment.amount,
              paidOn: payment.paidOn,
            }),
          );
        }
      }

      return [...registrationIds];
    });
  }

  /** For recording errors; its refunds go with it. */
  async deletePayment(payment: PaymentWithRefunds) {
    await ormTransaction(async () => {
      found(await models().Payment.where({ id: payment.id }).deleteFirst());
      await this.audit.record(
        paymentAuditEntry(auditSubject(payment), 'payment_deleted', {
          amount: payment.amount,
          refunded: refundedAmount(payment),
        }),
      );
    });
  }

  async refundPayment(
    payment: PaymentWithRefunds,
    data: PaymentRefundCreateData,
    createdByUserId: string,
  ) {
    return ormTransaction(async () => {
      // The registration first, then the payment: two refunds of one
      // registration see each other's reduction and refundable amount.
      if (payment.registrationId) {
        await models()
          .Registration.select('id')
          .where({ id: payment.registrationId })
          .forUpdate()
          .first();
      }
      await models()
        .Payment.select('id')
        .where({ id: payment.id })
        .forUpdate()
        .first();
      const current = found(await payments().where({ id: payment.id }).first());

      if (data.amount > refundableAmount(current)) {
        throw new ApiError(
          httpStatus.CONFLICT,
          'The refund is more than is left of the payment.',
        );
      }

      const amountDueReduction = data.reduceAmountDue
        ? await this.cancellationReduction(current, data.amount)
        : 0;

      const refund = await models().PaymentRefund.create({
        paymentId: current.id,
        amount: data.amount,
        refundedOn: data.refundedOn,
        reason: data.reason ?? null,
        amountDueReduction,
        createdByUserId,
      });

      if (amountDueReduction > 0 && current.registrationId) {
        await this.lowerAskedTotal(current.registrationId);
      }

      await this.audit.record(
        paymentAuditEntry(auditSubject(current), 'payment_refunded', {
          amount: refund.amount,
          amountDueReduction,
          refundedOn: refund.refundedOn,
        }),
      );

      return found(await payments().where({ id: current.id }).first());
    });
  }

  /** For recording errors; what it took off the amount due comes back. */
  async deleteRefund(payment: PaymentWithRefunds, refundId: string) {
    const refund = payment.refunds.find(({ id }) => id === refundId);
    if (!refund) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Refund not found');
    }

    return ormTransaction(async () => {
      found(
        await models().PaymentRefund.where({ id: refund.id }).deleteFirst(),
      );
      await this.audit.record(
        paymentAuditEntry(auditSubject(payment), 'payment_refund_deleted', {
          amount: refund.amount,
          amountDueReduction: refund.amountDueReduction,
        }),
      );

      return found(await payments().where({ id: payment.id }).first());
    });
  }

  async setAmountDue(registration: FeeRegistration, data: AmountDueUpdateData) {
    const reset = data.amount === null;

    await ormTransaction(async () => {
      found(
        await models()
          .Registration.where({ id: registration.id })
          .updateFirst({
            amountDueOverride: data.amount,
            amountDueNote: reset ? null : (data.note ?? null),
            amountDueAdjustedAt: reset ? null : new Date(),
          }),
      );
      await this.lowerAskedTotal(registration.id);

      await this.audit.record(
        paymentAuditEntry(
          { registrationId: registration.id, eventId: registration.eventId },
          reset ? 'amount_due_reset' : 'amount_due_adjusted',
          reset
            ? { quotedAmount: registration.quotedAmount }
            : {
                from:
                  registration.amountDueOverride ?? registration.quotedAmount,
                to: data.amount,
              },
        ),
      );
    });
  }

  /**
   * A full request asks for no more than is due: lowering the amount due lowers
   * it too, so once that is paid, raising it again is a new request.
   */
  private async lowerAskedTotal(registrationId: string) {
    const registration = found(
      await models()
        .Registration.select('quotedAmount', 'amountDueOverride', 'currency')
        .where({ id: registrationId })
        .include('payments', (rows) => rows.include('refunds'))
        .first(),
    );
    const amountDue =
      paymentBalance(
        registration,
        registration.currency ?? '',
        registration.payments,
      ).amountDue ?? 0;

    await models()
      .PaymentRequest.where({ registrationId })
      .where((request) => request.askedTotal.gt(amountDue))
      .updateAndCount({ askedTotal: amountDue });
  }

  /**
   * Paid minus refunded: the money a registration still holds.
   */
  private async heldAmount(registrationId: string): Promise<number> {
    const payments = await models()
      .Payment.where({ registrationId })
      .include('refunds')
      .all();

    return payments.reduce(
      (sum, payment) => sum + payment.amount - refundedAmount(payment),
      0,
    );
  }

  /**
   * Before deleting one registration: one still holding money needs a
   * settlement, recorded on its payments. Runs in the caller's transaction.
   */
  async settleForDeletion(
    registration: { id: string; eventId: string },
    settlement: PaymentSettlement | undefined,
  ): Promise<void> {
    const held = await this.heldAmount(registration.id);
    if (held === 0) {
      return;
    }
    if (!settlement) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'The registration still holds money: settle it first.',
        { code: PAYMENT_SETTLEMENT_REQUIRED },
      );
    }

    await models()
      .Payment.where({ registrationId: registration.id })
      .updateAndCount({ settlement });
    await this.audit.record(
      paymentAuditEntry(
        { registrationId: registration.id, eventId: registration.eventId },
        'payment_settled',
        { held, settlement },
      ),
    );
  }

  /**
   * Clears payer names of payments whose registration is gone, once the
   * retention period passed for the payment and its last refund — counted
   * from the end of that calendar year. The amounts stay.
   */
  async clearExpiredPayerNames(
    now = new Date(),
    years = DEFAULT_RECORD_RETENTION_YEARS,
  ): Promise<number> {
    // A 2016 payment is kept through 2026: due in 2027 with ten years.
    const cutoff = `${(now.getUTCFullYear() - years).toString()}-01-01`;

    return models()
      .Payment.where({ registrationId: null })
      .where((payment) =>
        and(
          payment.payerName.isNotNull(),
          payment.paidOn.lt(cutoff),
          payment.refunds.none((refund) => refund.refundedOn.gte(cutoff)),
        ),
      )
      .updateAndCount({ payerName: null });
  }

  /** Every payment and refund of the event, for the finance export. */
  async getExportData(eventId: string): Promise<FeeExportPayment[]> {
    return payments()
      .where({ eventId })
      .include('registration', (rows) => rows.select('paymentReference'))
      .orderBy([
        (payment) => payment.paidOn.asc(),
        (payment) => payment.id.asc(),
      ])
      .all();
  }

  /**
   * What a cancelling refund takes off the amount due: the part beyond any
   * overpayment, at most what is due.
   */
  private async cancellationReduction(
    payment: PaymentWithRefunds,
    amount: number,
  ): Promise<number> {
    if (!payment.registrationId) {
      return 0;
    }

    const registration = found(
      await models()
        .Registration.select('quotedAmount', 'amountDueOverride')
        .where({ id: payment.registrationId })
        .include('payments', (rows) => rows.include('refunds'))
        .first(),
    );
    const balance = paymentBalance(
      registration,
      payment.currency,
      registration.payments,
    );

    return Math.min(
      Math.max(0, amount - balance.overpaid),
      balance.amountDue ?? 0,
    );
  }
}

function payerName(registration: {
  firstName: string | null;
  lastName: string | null;
}): string | null {
  const name = [registration.firstName, registration.lastName]
    .filter(Boolean)
    .join(' ')
    .slice(0, 255);

  return name || null;
}

function auditSubject(payment: Pick<Payment, 'registrationRef' | 'eventId'>) {
  return { registrationId: payment.registrationRef, eventId: payment.eventId };
}
