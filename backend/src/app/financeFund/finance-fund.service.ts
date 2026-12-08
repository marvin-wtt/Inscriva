import type {
  BankAccount,
  FinanceFundKind,
  Translatable,
} from '@inscriva/common/entities';
import {
  bankAccountColumns,
  readBankAccount,
} from '#app/finance/finance.bank-account';
import { type FinanceFund, Prisma } from '#generated/prisma/client';
import { BaseService } from '#core/base/BaseService';
import { inject, injectable } from 'inversify';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import type { PrismaTransaction } from '#core/database/transaction';
import { AuditService } from '#app/audit/audit.service';
import { financeFundAuditPolicy } from '#app/financeFund/finance-fund.audit';
import {
  defaultFinanceFunds,
  type FinanceFundSeed,
} from '#app/financeFund/finance-fund.defaults';
import { ulid } from '#utils/ulid';
import type { FinanceFeeFunds } from '@inscriva/common/entities';

const usage = {
  _count: {
    select: {
      expenses: true,
      incomes: true,
      payouts: true,
      payments: true,
      transfersOut: true,
      transfersIn: true,
    },
  },
} as const satisfies Prisma.FinanceFundInclude;

const order = [
  { position: 'asc' },
  { id: 'asc' },
] as const satisfies Prisma.FinanceFundOrderByWithRelationInput[];

@injectable()
export class FinanceFundService extends BaseService {
  constructor(@inject(AuditService) private readonly audit: AuditService) {
    super();
  }

  async getFundById(eventId: string, id: string) {
    return this.prisma.financeFund.findFirst({ where: { id, eventId } });
  }

  /** Every fund, archived ones included: old records still name them. */
  async queryFunds(eventId: string) {
    return this.prisma.financeFund.findMany({
      where: { eventId },
      orderBy: order,
    });
  }

  async queryActiveFunds(eventId: string) {
    return this.db.financeFund.findMany({
      where: { eventId, archivedAt: null },
      orderBy: order,
    });
  }

  async createFund(
    eventId: string,
    data: {
      name: Translatable;
      kind?: FinanceFundKind | undefined;
      bankAccount?: BankAccount | null | undefined;
      openingBalance?: number | undefined;
    },
  ) {
    const kind = data.kind ?? 'ACCOUNT';

    return this.transaction(async (tx) => {
      // After the last, even with a gap left by a deleted fund.
      const { _max } = await tx.financeFund.aggregate({
        where: { eventId },
        _max: { position: true },
      });
      const position = (_max.position ?? -1) + 1;
      const fund = await tx.financeFund.create({
        data: {
          eventId,
          name: data.name,
          kind,
          ...accountColumns(kind, data.bankAccount ?? null),
          openingBalance: data.openingBalance ?? 0,
          position,
        },
      });

      await this.audit.created(financeFundAuditPolicy, fund);

      return fund;
    });
  }

  async updateFund(
    fund: FinanceFund,
    data: {
      name?: Translatable | undefined;
      kind?: FinanceFundKind | undefined;
      bankAccount?: BankAccount | null | undefined;
      openingBalance?: number | undefined;
      archived?: boolean | undefined;
    },
  ) {
    const kind = data.kind ?? fund.kind;

    return this.transaction(async (tx) => {
      if (kind === 'CASH' && fund.kind !== 'CASH') {
        await this.assertNoPendingTransfers(tx, fund);
      }
      const archiving = data.archived === true && fund.archivedAt === null;
      if (archiving) {
        await this.releaseFund(tx, fund);
      }

      const after = await tx.financeFund.update({
        where: { id: fund.id },
        data: {
          name: data.name,
          kind,
          // A cash box has no account; one switched to cash loses it.
          ...(kind === 'CASH' || data.bankAccount !== undefined
            ? accountColumns(kind, data.bankAccount ?? null)
            : {}),
          openingBalance: data.openingBalance,
          archivedAt:
            data.archived === undefined
              ? undefined
              : data.archived
                ? (fund.archivedAt ?? new Date())
                : null,
        },
      });

      await this.audit.updated(financeFundAuditPolicy, fund, after);

      return after;
    });
  }

  /** Pending transfers are bank transfers: both ends must stay accounts. */
  private async assertNoPendingTransfers(
    tx: PrismaTransaction,
    fund: FinanceFund,
  ) {
    const pending = await tx.fundTransfer.count({
      where: {
        transferredOn: null,
        OR: [{ fromFundId: fund.id }, { toFundId: fund.id }],
      },
    });
    if (pending > 0) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'A fund with transfers still to make stays an account.',
        { code: 'FINANCE_FUND_PENDING_TRANSFERS' },
      );
    }
  }

  /** Only an unused fund goes; a used one is archived instead. */
  async deleteFund(fund: FinanceFund) {
    const inUse = () =>
      new ApiError(httpStatus.CONFLICT, 'A fund in use can only be archived.', {
        code: 'FINANCE_FUND_IN_USE',
      });

    try {
      await this.transaction(async (tx) => {
        const used = await tx.financeFund.findUniqueOrThrow({
          where: { id: fund.id },
          include: usage,
        });
        if (Object.values(used._count).some((count) => count > 0)) {
          throw inUse();
        }
        if (fund.archivedAt === null) {
          await this.releaseFund(tx, fund);
        }
        await tx.financeFund.delete({ where: { id: fund.id } });
        await this.audit.deleted(financeFundAuditPolicy, fund);
      });
    } catch (error) {
      // Something recorded against it after the check: the key refuses.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw inUse();
      }
      throw error;
    }
  }

  /** Applies a new order; ids left out keep their place after the given ones. */
  async reorderFunds(eventId: string, ids: string[]) {
    const funds = await this.queryFunds(eventId);
    const known = new Set(funds.map((fund) => fund.id));
    if (ids.some((id) => !known.has(id))) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Unknown fund.', {
        code: 'FINANCE_FUND_INVALID',
      });
    }
    const ordered = [
      ...ids,
      ...funds.map((fund) => fund.id).filter((id) => !ids.includes(id)),
    ];

    return this.transaction(async (tx) => {
      for (const [position, id] of ordered.entries()) {
        const before = funds.find((fund) => fund.id === id);
        if (before?.position !== position) {
          await tx.financeFund.update({ where: { id }, data: { position } });
        }
      }

      return tx.financeFund.findMany({ where: { eventId }, orderBy: order });
    });
  }

  /** An active fund of the event that may receive a new record. */
  async assertAssignable(
    eventId: string,
    fundId: string,
    options: { allowArchived?: boolean } = {},
  ) {
    const fund = await this.db.financeFund.findFirst({
      where: { id: fundId, eventId },
    });

    if (!fund) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Unknown fund.', {
        code: 'FINANCE_FUND_INVALID',
      });
    }
    if (fund.archivedAt && !options.allowArchived) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'This fund is archived.', {
        code: 'FINANCE_FUND_ARCHIVED',
      });
    }

    return fund;
  }

  /**
   * The fund a new record goes to: the one asked for, checked, else the
   * first active fund. There always is one.
   */
  async resolveFund(
    eventId: string,
    fundId: string | null | undefined,
    options: { allowArchived?: boolean } = {},
  ) {
    if (fundId) {
      await this.assertAssignable(eventId, fundId, options);
      return fundId;
    }

    return this.firstFundId(eventId);
  }

  /** The default fund of a group's fees, else the first active fund. */
  async feeFundId(eventId: string, group: string | null) {
    if (group) {
      const entry = await this.db.financeFeeFund.findUnique({
        where: { eventId_group: { eventId, group } },
        include: { fund: { select: { archivedAt: true } } },
      });
      if (entry?.fund.archivedAt === null) {
        return entry.fundId;
      }
    }

    return this.firstFundId(eventId);
  }

  async getFeeFunds(eventId: string): Promise<FinanceFeeFunds> {
    const entries = await this.prisma.financeFeeFund.findMany({
      where: { eventId },
    });

    return Object.fromEntries(entries.map((e) => [e.group, e.fundId]));
  }

  /** Sets the default fund of the given groups; only the event's groups count. */
  async updateFeeFunds(
    eventId: string,
    countries: readonly string[],
    feeFunds: FinanceFeeFunds,
  ) {
    await this.transaction(async (tx) => {
      for (const [group, fundId] of Object.entries(feeFunds)) {
        if (!countries.includes(group)) {
          throw new ApiError(httpStatus.BAD_REQUEST, 'Unknown group.', {
            code: 'FINANCE_FUND_GROUP_INVALID',
          });
        }
        await this.assertAssignable(eventId, fundId);
        await tx.financeFeeFund.upsert({
          where: { eventId_group: { eventId, group } },
          create: { eventId, group, fundId },
          update: { fundId },
        });
      }
    });

    return this.getFeeFunds(eventId);
  }

  /**
   * A reference event's active funds with fresh ids and nothing in them, and
   * its fee defaults. Falls back to the defaults if it has no fund.
   */
  async cloneFunds(
    referenceEventId: string,
    countries: readonly string[],
  ): Promise<FinanceFundSeed> {
    const funds = await this.prisma.financeFund.findMany({
      where: { eventId: referenceEventId, archivedAt: null },
      orderBy: order,
    });
    if (funds.length === 0) {
      return defaultFinanceFunds(countries);
    }

    const ids = new Map(funds.map((fund) => [fund.id, ulid()]));
    const feeFunds = await this.getFeeFunds(referenceEventId);
    const first = ids.get(funds[0].id) ?? ulid();

    return {
      funds: funds.map((fund, position) => ({
        id: ids.get(fund.id) ?? ulid(),
        name: fund.name as Translatable,
        kind: fund.kind,
        ...accountColumns(fund.kind, readBankAccount(fund)),
        position,
      })),
      feeFunds: countries.map((group) => ({
        group,
        fundId: ids.get(feeFunds[group] ?? '') ?? first,
      })),
    };
  }

  private async firstFundId(eventId: string) {
    const fund = await this.db.financeFund.findFirst({
      where: { eventId, archivedAt: null },
      orderBy: order,
      select: { id: true },
    });
    if (!fund) {
      throw new ApiError(
        httpStatus.INTERNAL_SERVER_ERROR,
        'The event has no active fund.',
      );
    }

    return fund.id;
  }

  /**
   * Before a fund is archived or deleted: refuses for the last active one,
   * and hands its groups' fees to the first other active fund.
   */
  private async releaseFund(tx: PrismaTransaction, fund: FinanceFund) {
    const next = await tx.financeFund.findFirst({
      where: { eventId: fund.eventId, archivedAt: null, id: { not: fund.id } },
      orderBy: order,
      select: { id: true },
    });
    if (!next) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'An event keeps at least one active fund.',
        { code: 'FINANCE_FUND_LAST_ACTIVE' },
      );
    }

    await tx.financeFeeFund.updateMany({
      where: { fundId: fund.id },
      data: { fundId: next.id },
    });
  }
}

/** The bank columns for a fund of this kind: none on a cash box. */
function accountColumns(
  kind: FinanceFundKind,
  bankAccount: BankAccount | null,
) {
  return bankAccountColumns(kind === 'CASH' ? null : bankAccount);
}
