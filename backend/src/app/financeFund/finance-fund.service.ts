import type {
  BankAccount,
  FinanceFundKind,
  Translatable,
} from '@inscriva/common/entities';
import {
  bankAccountColumns,
  readBankAccount,
} from '#app/finance/finance.bank-account';
import type { FinanceFund } from '#core/database/models';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import { isForeignKeyViolation } from '#core/database/errors';
import { or } from '@prisma/orm-postgres/orm-client';
import { inject, injectable } from 'inversify';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import { AuditService } from '#app/audit/audit.service';
import { financeFundAuditPolicy } from '#app/financeFund/finance-fund.audit';
import {
  defaultFinanceFunds,
  type FinanceFundSeed,
} from '#app/financeFund/finance-fund.defaults';
import { ulid } from '#utils/ulid';
import type { FinanceFeeFunds } from '@inscriva/common/entities';

const funds = () =>
  models().FinanceFund.orderBy([
    (fund) => fund.position.asc(),
    (fund) => fund.id.asc(),
  ]);

@injectable()
export class FinanceFundService {
  constructor(@inject(AuditService) private readonly audit: AuditService) {}

  async getFundById(eventId: string, id: string) {
    return models().FinanceFund.where({ id, eventId }).first();
  }

  /** Every fund, archived ones included: old records still name them. */
  async queryFunds(eventId: string) {
    return funds().where({ eventId }).all();
  }

  async queryActiveFunds(eventId: string) {
    return funds().where({ eventId, archivedAt: null }).all();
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

    return ormTransaction(async () => {
      // After the last, even with a gap left by a deleted fund.
      const { last } = await models()
        .FinanceFund.where({ eventId })
        .aggregate((row) => ({ last: row.max('position') }));
      const fund = await models().FinanceFund.create({
        eventId,
        name: data.name,
        kind,
        ...accountColumns(kind, data.bankAccount ?? null),
        openingBalance: data.openingBalance ?? 0,
        position: (last ?? -1) + 1,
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

    return ormTransaction(async () => {
      if (kind === 'CASH' && fund.kind !== 'CASH') {
        await this.assertNoPendingTransfers(fund);
      }
      const archiving = data.archived === true && fund.archivedAt === null;
      if (archiving) {
        await this.releaseFund(fund);
      }

      const after = found(
        await models()
          .FinanceFund.where({ id: fund.id })
          .updateFirst({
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
          }),
      );

      await this.audit.updated(financeFundAuditPolicy, fund, after);

      return after;
    });
  }

  /** Pending transfers are bank transfers: both ends must stay accounts. */
  private async assertNoPendingTransfers(fund: FinanceFund) {
    const pending = await models()
      .FundTransfer.select('id')
      .where({ transferredOn: null })
      .where((row) => or(row.fromFundId.eq(fund.id), row.toFundId.eq(fund.id)))
      .first();
    if (pending) {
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
      await ormTransaction(async () => {
        const {
          expenses,
          incomes,
          payouts,
          payments,
          transfersOut,
          transfersIn,
        } = found(
          await models()
            .FinanceFund.where({ id: fund.id })
            .include('expenses', (rows) => rows.count())
            .include('incomes', (rows) => rows.count())
            .include('payouts', (rows) => rows.count())
            .include('payments', (rows) => rows.count())
            .include('transfersOut', (rows) => rows.count())
            .include('transfersIn', (rows) => rows.count())
            .first(),
        );
        const used =
          expenses + incomes + payouts + payments + transfersOut + transfersIn;
        if (used > 0) {
          throw inUse();
        }
        if (fund.archivedAt === null) {
          await this.releaseFund(fund);
        }
        found(await models().FinanceFund.where({ id: fund.id }).deleteFirst());
        await this.audit.deleted(financeFundAuditPolicy, fund);
      });
    } catch (error) {
      // Something recorded against it after the check: the key refuses.
      if (isForeignKeyViolation(error)) {
        throw inUse();
      }
      throw error;
    }
  }

  /** Applies a new order; ids left out keep their place after the given ones. */
  async reorderFunds(eventId: string, ids: string[]) {
    const current = await this.queryFunds(eventId);
    const known = new Set<string>(current.map((fund) => fund.id));
    if (ids.some((id) => !known.has(id))) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Unknown fund.', {
        code: 'FINANCE_FUND_INVALID',
      });
    }
    const ordered = [
      ...ids,
      ...current
        .map((fund): string => fund.id)
        .filter((id) => !ids.includes(id)),
    ];

    return ormTransaction(async () => {
      for (const [position, id] of ordered.entries()) {
        const before = current.find((fund) => fund.id === id);
        if (before?.position !== position) {
          found(
            await models().FinanceFund.where({ id }).updateFirst({ position }),
          );
        }
      }

      return this.queryFunds(eventId);
    });
  }

  /** An active fund of the event that may receive a new record. */
  async assertAssignable(
    eventId: string,
    fundId: string,
    options: { allowArchived?: boolean } = {},
  ) {
    const fund = await this.getFundById(eventId, fundId);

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

    return (await this.firstFund(eventId)).id;
  }

  /** The default fund of a group's fees, else the first active fund. */
  async feeFund(eventId: string, group: string | null): Promise<FinanceFund> {
    if (group) {
      const entry = await models()
        .FinanceFeeFund.where({ eventId, group })
        .include('fund')
        .first();
      if (entry?.fund.archivedAt === null) {
        return entry.fund;
      }
    }

    return this.firstFund(eventId);
  }

  async getFeeFunds(eventId: string): Promise<FinanceFeeFunds> {
    const entries = await models().FinanceFeeFund.where({ eventId }).all();

    return Object.fromEntries(entries.map((e) => [e.group, e.fundId]));
  }

  /** Sets the default fund of the given groups; only the event's groups count. */
  async updateFeeFunds(
    eventId: string,
    countries: readonly string[],
    feeFunds: FinanceFeeFunds,
  ) {
    await ormTransaction(async () => {
      for (const [group, fundId] of Object.entries(feeFunds)) {
        if (!countries.includes(group)) {
          throw new ApiError(httpStatus.BAD_REQUEST, 'Unknown group.', {
            code: 'FINANCE_FUND_GROUP_INVALID',
          });
        }
        await this.assertAssignable(eventId, fundId);
        await models().FinanceFeeFund.upsert({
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
    const active = await this.queryActiveFunds(referenceEventId);
    if (active.length === 0) {
      return defaultFinanceFunds(countries);
    }

    const ids = new Map<string, string>(
      active.map((fund) => [fund.id, ulid()]),
    );
    const feeFunds = await this.getFeeFunds(referenceEventId);
    const first = ids.get(active[0].id) ?? ulid();

    return {
      funds: active.map((fund, position) => ({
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

  private async firstFund(eventId: string): Promise<FinanceFund> {
    const fund = await funds().where({ eventId, archivedAt: null }).first();
    if (!fund) {
      throw new ApiError(
        httpStatus.INTERNAL_SERVER_ERROR,
        'The event has no active fund.',
      );
    }

    return fund;
  }

  /**
   * Before a fund is archived or deleted: refuses for the last active one,
   * and hands its groups' fees to the first other active fund.
   */
  private async releaseFund(fund: FinanceFund) {
    const next = await funds()
      .select('id')
      .where({ eventId: fund.eventId, archivedAt: null })
      .where((row) => row.id.neq(fund.id))
      .first();
    if (!next) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'An event keeps at least one active fund.',
        { code: 'FINANCE_FUND_LAST_ACTIVE' },
      );
    }

    await models()
      .FinanceFeeFund.where({ fundId: fund.id })
      .updateAndCount({ fundId: next.id });
  }
}

/** The bank columns for a fund of this kind: none on a cash box. */
function accountColumns(
  kind: FinanceFundKind,
  bankAccount: BankAccount | null,
) {
  return bankAccountColumns(kind === 'CASH' ? null : bankAccount);
}
