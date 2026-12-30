import { inject, injectable } from 'inversify';
import httpStatus from 'http-status';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import ApiError from '#core/router/ApiError';
import {
  normalizePartyName,
  partyNameKey,
  pickSpelling,
} from '@inscriva/common/domain/finance';
import type {
  EventManagerRole,
  FinancePartyLinkResult,
} from '@inscriva/common/entities';
import { AuditService } from '#app/audit/audit.service';
import { expenseAuditPolicy } from '#app/expense/expense.audit';
import { payoutAuditPolicy } from '#app/payout/payout.audit';

export interface FinanceParty {
  userId: string | null;
  name: string | null;
}

export interface KnownParties {
  managers: {
    userId: string;
    name: string;
    role: EventManagerRole;
    expired: boolean;
  }[];
  names: string[];
}

function isExpired(expiresAt: Date | null): boolean {
  return expiresAt !== null && expiresAt <= new Date();
}

/**
 * Who paid, received or got paid out. A user must manage the event and their
 * name is snapshotted, so it survives them leaving or deleting their account;
 * anyone else is a name only. Neither means event funds.
 */
@injectable()
export class FinancePartyService {
  constructor(@inject(AuditService) private readonly audit: AuditService) {}

  async resolveParty(
    eventId: string,
    party: { userId?: string | null; name?: string | null },
  ): Promise<FinanceParty> {
    if (party.userId) {
      const manager = await models()
        .EventManager.where({ eventId, userId: party.userId })
        .include('user', (user) => user.select('name'))
        .first();

      if (!manager?.user) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          'Only managers of this event can be picked by account.',
          { code: 'FINANCE_PARTY_NOT_MANAGER' },
        );
      }

      return { userId: party.userId, name: manager.user.name };
    }

    // An empty name counts as none: event funds.
    const name = normalizePartyName(party.name ?? '');
    if (name.length === 0) {
      return { userId: null, name: null };
    }

    return (await this.matchKnown(eventId, name)) ?? { userId: null, name };
  }

  /**
   * Who an event's money can be filed under: its managers with an account,
   * expired ones included, and every name typed before. Spellings that differ
   * in case stay apart, as in the balances.
   */
  async listKnown(eventId: string): Promise<KnownParties> {
    // Expired access counts: money owed to them doesn't expire, and leaving
    // them out would split their balance.
    const managers = await models()
      .EventManager.where({ eventId })
      .where((manager) => manager.userId.isNotNull())
      .select('role', 'expiresAt')
      .include('user', (user) => user.select('id', 'name'))
      .all();
    const expenses = await models()
      .Expense.where({ eventId, paidByUserId: null })
      .where((expense) => expense.paidByName.isNotNull())
      .select('paidByName')
      .distinct('paidByName')
      .all();
    const payouts = await models()
      .Payout.where({ eventId, recipientUserId: null })
      .select('recipientName')
      .distinct('recipientName')
      .all();

    return {
      managers: managers.flatMap(({ role, expiresAt, user }) =>
        user
          ? [
              {
                userId: user.id,
                name: user.name,
                role: role as EventManagerRole,
                expired: isExpired(expiresAt),
              },
            ]
          : [],
      ),
      names: [
        ...new Set<string>([
          ...expenses.flatMap((e) => e.paidByName ?? []),
          ...payouts.map((p) => p.recipientName),
        ]),
      ],
    };
  }

  /**
   * A typed name that is already someone: the manager of that name, else the
   * name as typed before. Balances group by account or exact name, so a
   * second spelling would split the person. Two managers of one name are
   * ambiguous and left as typed.
   */
  private async matchKnown(
    eventId: string,
    name: string,
  ): Promise<FinanceParty | undefined> {
    const key = partyNameKey(name);
    const known = await this.listKnown(eventId);

    const accounts = known.managers.filter((m) => partyNameKey(m.name) === key);
    if (accounts.length > 1) {
      return undefined;
    }
    if (accounts[0]) {
      return { userId: accounts[0].userId, name: accounts[0].name };
    }

    const typed = pickSpelling(
      known.names.filter((spelling) => partyNameKey(spelling) === key),
    );
    return typed ? { userId: null, name: typed } : undefined;
  }

  /**
   * Files everything under a typed name to a manager's account, e.g. once
   * that person has joined: otherwise their balance stays split in two.
   * Only the exact spelling moves, as the balances group by it.
   */
  async linkName(
    eventId: string,
    name: string,
    userId: string,
  ): Promise<FinancePartyLinkResult> {
    return ormTransaction(async () => {
      const account = await this.resolveParty(eventId, { userId });
      const accountName = account.name ?? name;

      const expenses = await models()
        .Expense.where({ eventId, paidByUserId: null, paidByName: name })
        .all();
      const payouts = await models()
        .Payout.where({ eventId, recipientUserId: null, recipientName: name })
        .all();

      for (const expense of expenses) {
        const after = found(
          await models()
            .Expense.where({ id: expense.id })
            .updateFirst({ paidByUserId: userId, paidByName: accountName }),
        );
        await this.audit.updated(expenseAuditPolicy, expense, after);
      }
      for (const payout of payouts) {
        const after = found(
          await models().Payout.where({ id: payout.id }).updateFirst({
            recipientUserId: userId,
            recipientName: accountName,
          }),
        );
        await this.audit.updated(payoutAuditPolicy, payout, after);
      }

      return { expenses: expenses.length, payouts: payouts.length };
    });
  }

  /**
   * Before an account goes, its records fall back to their name snapshot:
   * one name throughout, so a rename in between doesn't split the person
   * (or make their statements look outdated).
   */
  // Part of the account's deletion, which still runs on Prisma 7.
  async keepAccountName(account: { id: string; name: string }) {
    await ormTransaction(async () => {
      await models()
        .Expense.where({ paidByUserId: account.id })
        .updateAndCount({ paidByName: account.name });
      await models()
        .Payout.where({ recipientUserId: account.id })
        .updateAndCount({ recipientName: account.name });
    });
  }
}
