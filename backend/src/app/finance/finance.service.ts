import { inject, injectable } from 'inversify';
import { AuditService } from '#app/audit/audit.service';
import { FinancePartyService } from '#app/finance/finance-party.service';
import httpStatus from 'http-status';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import ApiError from '#core/router/ApiError';
import {
  computeBalances,
  computeCategoryTotals,
  computeFundBalances,
  summarizeFees,
  summarizeIncome,
  summaryResults,
} from '#app/finance/finance.balances';
import type {
  FinanceBalance,
  FinanceParties,
  FinanceSettings,
  FinanceSettingsUpdateData,
  FinanceSummary,
  Translatable,
} from '@inscriva/common/entities';

@injectable()
export class FinanceService {
  constructor(
    @inject(AuditService) private readonly audit: AuditService,
    @inject(FinancePartyService)
    private readonly partyService: FinancePartyService,
  ) {}

  /** With `userId`, only that person's balance (possibly none). */
  async getBalances(
    eventId: string,
    userId?: string,
  ): Promise<FinanceBalance[]> {
    const { expenses, payouts } = await this.loadLedger(eventId);
    const balances = computeBalances(expenses, payouts);

    return userId ? balances.filter((b) => b.userId === userId) : balances;
  }

  async getSummary(eventId: string, currency: string): Promise<FinanceSummary> {
    const { expenses, payouts } = await this.loadLedger(eventId);
    const balances = computeBalances(expenses, payouts);
    const { incomes, payments, fees } = await this.loadIncome(
      eventId,
      currency,
    );
    const [funds, transfers] = await Promise.all([
      models()
        .FinanceFund.select('id', 'openingBalance')
        .where({ eventId })
        .orderBy([(fund) => fund.position.asc(), (fund) => fund.id.asc()])
        .all(),
      models()
        .FundTransfer.select(
          'fromFundId',
          'toFundId',
          'amount',
          'transferredOn',
        )
        .where({ eventId })
        .all(),
    ]);

    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
    const spent = expenses.filter((e) => e.type === 'EXPENSE');
    const refunded = expenses.filter((e) => e.type === 'REFUND');
    const paid = spent.filter((e) => e.paidOn !== null);
    const unpaid = expenses.filter((e) => e.paidOn === null);
    const byPerson = (e: (typeof expenses)[number]) =>
      e.paidByUserId !== null || e.paidByName !== null;
    const signed = (e: (typeof expenses)[number]) =>
      e.type === 'REFUND' ? -e.amount : e.amount;
    // Invoices still to pay count all the same: the event will pay them.
    const total =
      sum(spent.map((e) => e.amount)) - sum(refunded.map((e) => e.amount));
    const income = summarizeIncome(incomes);

    return {
      currency,
      expenses: sum(spent.map((e) => e.amount)),
      refunds: sum(refunded.map((e) => e.amount)),
      total,
      unpaid: sum(unpaid.map(signed)),
      owedToPeople: sum(balances.map((b) => Math.max(b.balance, 0))),
      owedToEvent: sum(balances.map((b) => Math.max(-b.balance, 0))),
      toTransfer: sum(balances.map((b) => b.toPay)),
      paidByPeople: sum(paid.filter(byPerson).map((e) => e.amount)),
      paidByFunds: sum(paid.filter((e) => !byPerson(e)).map((e) => e.amount)),
      funds: computeFundBalances(
        funds,
        { expenses, incomes, payments, payouts, transfers },
        currency,
      ),
      receiptCount: expenses.length,
      receiptsWithoutFile: expenses
        .filter((e) => e.files === 0)
        .map((e) => e.receiptNumber),
      receiptsPending: expenses
        .filter((e) => e.date === null)
        .map((e) => e.receiptNumber),
      receiptsUnpaid: unpaid.map((e) => e.receiptNumber),
      byCategory: computeCategoryTotals(expenses),
      ...income,
      ...fees,
      ...summaryResults({ ...income, ...fees, total }),
    };
  }

  async getSettings(eventId: string): Promise<FinanceSettings> {
    const finance = found(
      await models().EventFinance.where({ eventId }).first(),
    );

    return {
      payoutNumberPrefix: finance.payoutNumberPrefix,
      // The counters count deleted records too, whose numbers may still be
      // on paper in someone's folder.
      payoutNumberPrefixLocked: finance.lastPayoutNumber > 0,
      incomeNumberPrefix: finance.incomeNumberPrefix,
      incomeNumberPrefixLocked: finance.lastIncomeNumber > 0,
      transferNumberPrefix: finance.transferNumberPrefix,
      transferNumberPrefixLocked: finance.lastTransferNumber > 0,
      lockedAt: finance.lockedAt?.toISOString() ?? null,
    };
  }

  async isLocked(eventId: string): Promise<boolean> {
    const finance = found(
      await models().EventFinance.select('lockedAt').where({ eventId }).first(),
    );

    return finance.lockedAt !== null;
  }

  async updateSettings(
    eventId: string,
    data: FinanceSettingsUpdateData,
  ): Promise<FinanceSettings> {
    const settings = await this.getSettings(eventId);

    for (const sequence of ['payout', 'income', 'transfer'] as const) {
      const { field, counter, code } = PREFIXES[sequence];
      const prefix = data[field];
      if (prefix === undefined || prefix === settings[field]) {
        continue;
      }

      await ormTransaction(async () => {
        // Conditional on the counter, so a record created meanwhile can't
        // end up with the old prefix.
        const count = await models()
          .EventFinance.where({ eventId, [counter]: 0 })
          .updateAndCount({ [field]: prefix });
        if (count === 0) {
          throw new ApiError(
            httpStatus.CONFLICT,
            `The ${sequence} prefix is fixed once a ${sequence} exists.`,
            { code },
          );
        }

        await this.audit.record({
          action: 'updated',
          entityType: 'event',
          entityId: eventId,
          eventId,
          details: { changedFields: [field], values: { [field]: prefix } },
        });
      });
    }

    const { locked } = data;
    if (locked !== undefined && locked !== (settings.lockedAt !== null)) {
      await ormTransaction(async () => {
        found(
          await models()
            .EventFinance.where({ eventId })
            .updateFirst({ lockedAt: locked ? new Date() : null }),
        );
        await this.audit.record({
          action: 'updated',
          entityType: 'event',
          entityId: eventId,
          eventId,
          details: { changedFields: ['locked'], values: { locked } },
        });
      });
    }

    return this.getSettings(eventId);
  }

  /**
   * Managers with an account, expired ones last, and the names typed before —
   * suggested so balances, which group by exact name, don't split on a typo.
   */
  async getParties(
    eventId: string,
    selfUserId: string,
  ): Promise<FinanceParties> {
    const [{ managers, names }, funds] = await Promise.all([
      this.partyService.listKnown(eventId),
      models()
        .FinanceFund.select('id', 'name')
        .where({ eventId, archivedAt: null })
        .orderBy([(fund) => fund.position.asc(), (fund) => fund.id.asc()])
        .all(),
    ]);

    return {
      managers: managers.sort(
        (a, b) =>
          Number(a.expired) - Number(b.expired) || a.name.localeCompare(b.name),
      ),
      names: names.sort((a, b) => a.localeCompare(b)),
      selfUserId,
      funds: funds.map((fund) => ({
        id: fund.id,
        name: fund.name as Translatable,
      })),
    };
  }

  /** Everything the export and the receipt ZIP are built from. */
  async getExportData(eventId: string) {
    const [
      event,
      finance,
      expenses,
      payouts,
      incomes,
      categories,
      funds,
      transfers,
      payments,
    ] = await Promise.all([
      models().Event.select('currency').where({ id: eventId }).first(),
      models()
        .EventFinance.select(
          'payoutNumberPrefix',
          'incomeNumberPrefix',
          'transferNumberPrefix',
        )
        .where({ eventId })
        .first(),
      models()
        .Expense.where({ eventId })
        .include('files', (files) => files.orderBy((file) => file.id.asc()))
        .orderBy((expense) => expense.receiptNumber.asc())
        .all(),
      models()
        .Payout.where({ eventId })
        .orderBy((payout) => payout.number.asc())
        .all(),
      models()
        .Income.where({ eventId })
        .include('files', (files) => files.orderBy((file) => file.id.asc()))
        .orderBy((income) => income.number.asc())
        .all(),
      models().FinanceCategory.where({ eventId }).all(),
      models()
        .FinanceFund.where({ eventId })
        .orderBy([(fund) => fund.position.asc(), (fund) => fund.id.asc()])
        .all(),
      models()
        .FundTransfer.where({ eventId })
        .include('files', (files) => files.orderBy((file) => file.id.asc()))
        .orderBy((transfer) => transfer.number.asc())
        .all(),
      // Totals per fund only: no payer data, unlike the fee sheet.
      models()
        .Payment.select('fundId', 'amount', 'currency')
        .where({ eventId, status: 'PAID' })
        .include('refunds', (refunds) =>
          refunds.select('amount').where({ status: 'REFUNDED' }),
        )
        .all(),
    ]);

    const { currency } = found(event);

    return {
      currency,
      ...found(finance),
      expenses,
      payouts,
      incomes,
      categories,
      funds,
      transfers,
      fundBalances: computeFundBalances(
        funds,
        { expenses, incomes, payments, payouts, transfers },
        currency,
      ),
    };
  }

  private async loadLedger(eventId: string) {
    const [expenses, payouts] = await Promise.all([
      models()
        .Expense.select(
          'receiptNumber',
          'date',
          'paidOn',
          'type',
          'amount',
          'categoryId',
          'paidByUserId',
          'paidByName',
          'fundId',
        )
        .where({ eventId })
        .include('files', (files) => files.count())
        .orderBy((expense) => expense.receiptNumber.asc())
        .all(),
      models()
        .Payout.select(
          'direction',
          'amount',
          'paidOn',
          'recipientUserId',
          'recipientName',
          'fundId',
        )
        .where({ eventId })
        .orderBy((payout) => payout.number.asc())
        .all(),
    ]);

    return { expenses, payouts };
  }

  /** Manual income, and the registration fees received and still owed. */
  private async loadIncome(eventId: string, currency: string) {
    const [incomes, payments, registrations] = await Promise.all([
      models()
        .Income.select('amount', 'receivedOn', 'categoryId', 'fundId')
        .where({ eventId })
        .all(),
      models()
        .Payment.select('amount', 'currency', 'fundId')
        .where({ eventId, status: 'PAID' })
        .include('registration', (rows) => rows.select('group'))
        .include('refunds', (refunds) =>
          refunds.select('amount').where({ status: 'REFUNDED' }),
        )
        .all(),
      models()
        .Registration.select(
          'group',
          'status',
          'currency',
          'quotedAmount',
          'amountDueOverride',
        )
        .where({ eventId })
        .include('payments', (rows) =>
          rows
            .select('amount')
            .where({ status: 'PAID' })
            .include('refunds', (refunds) =>
              refunds
                .select('amount', 'amountDueReduction')
                .where({ status: 'REFUNDED' }),
            ),
        )
        .all(),
    ]);

    const feeRegistrations = registrations.map((registration) => ({
      ...registration,
      accepted: registration.status === 'ACCEPTED',
      currency: registration.currency ?? currency,
    }));

    return {
      incomes,
      payments,
      fees: summarizeFees(payments, feeRegistrations, currency),
    };
  }
}

const PREFIXES = {
  payout: {
    field: 'payoutNumberPrefix',
    counter: 'lastPayoutNumber',
    code: 'PAYOUT_PREFIX_LOCKED',
  },
  income: {
    field: 'incomeNumberPrefix',
    counter: 'lastIncomeNumber',
    code: 'INCOME_PREFIX_LOCKED',
  },
  transfer: {
    field: 'transferNumberPrefix',
    counter: 'lastTransferNumber',
    code: 'TRANSFER_PREFIX_LOCKED',
  },
} as const;
