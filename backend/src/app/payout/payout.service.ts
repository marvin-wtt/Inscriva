import {
  bankAccountColumns,
  readBankAccount,
} from '#app/finance/finance.bank-account';
import type { File, Payout, Prisma } from '#generated/prisma/client';
import { BaseService } from '#core/base/BaseService';
import { inject, injectable } from 'inversify';
import { ownedWhere } from '#core/permission/ownership';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import { AuditService } from '#app/audit/audit.service';
import { FileService } from '#app/file/file.service';
import { FinancePartyService } from '#app/finance/finance-party.service';
import { FinanceFundService } from '#app/financeFund/finance-fund.service';
import { nextFinanceNumber } from '#app/finance/finance.sequence';
import { payoutAuditPolicy } from '#app/payout/payout.audit';
import {
  freezeStatement,
  isStatementOutdated,
  readStatement,
  restateStatement,
  statementWordingChanges,
  type StatementContext,
  type StatementExpense,
  type StatementPayout,
} from '#app/payout/payout.statement';
import type {
  PayoutBankAccount,
  PayoutDirection,
  PayoutStatementChange,
} from '@inscriva/common/entities';
import type { PrismaTransaction } from '#core/database/transaction';

export interface PayoutWithPrefix extends Payout {
  finance: { payoutNumberPrefix: string };
  createdBy: { name: string } | null;
  files: File[];
}

/** As the resource shows it: with the statement checked. */
export type PayoutView = PayoutWithPrefix & {
  outdated: boolean;
  statementChanges: PayoutStatementChange[];
};

const include = {
  finance: { select: { payoutNumberPrefix: true } },
  createdBy: { select: { name: true } },
  files: { orderBy: { id: 'asc' } },
} as const satisfies Prisma.PayoutInclude;

const statementExpenseSelect = {
  id: true,
  receiptNumber: true,
  type: true,
  amount: true,
  date: true,
  paidOn: true,
  description: true,
  categoryId: true,
  paidByUserId: true,
  paidByName: true,
} as const satisfies Prisma.ExpenseSelect;

const statementPayoutSelect = {
  id: true,
  number: true,
  direction: true,
  amount: true,
  paidOn: true,
  recipientUserId: true,
  recipientName: true,
  createdAt: true,
} as const satisfies Prisma.PayoutSelect;

export interface PayoutCreateInput {
  recipientUserId?: string | null | undefined;
  recipientName?: string | null | undefined;
  direction: PayoutDirection;
  amount: number;
  paidOn?: string | null | undefined;
  note?: string | null | undefined;
  fundId?: string | undefined;
  bankAccount?: PayoutBankAccount | null | undefined;
}

/** Amount, direction and recipient are frozen in the statement. */
export interface PayoutUpdateInput {
  paidOn?: string | null | undefined;
  note?: string | null | undefined;
  fundId?: string | undefined;
  bankAccount?: PayoutBankAccount | null | undefined;
  fileIds?: string[] | undefined;
  /** Restates an unsigned, current statement in this language. */
  locale?: string | undefined;
}

@injectable()
export class PayoutService extends BaseService {
  constructor(
    @inject(AuditService) private readonly audit: AuditService,
    @inject(FileService) private readonly fileService: FileService,
    @inject(FinancePartyService)
    private readonly partyService: FinancePartyService,
    @inject(FinanceFundService)
    private readonly fundService: FinanceFundService,
  ) {
    super();
  }

  async getPayoutById(eventId: string, id: string) {
    return this.prisma.payout.findFirst({ where: { id, eventId }, include });
  }

  /** Not scoped to an event: for the file guard, which starts from a file. */
  async findPayout(id: string) {
    return this.prisma.payout.findUnique({ where: { id }, include });
  }

  /** With `ownerId`, only the payouts that person owns. */
  async queryPayouts(eventId: string, ownerId?: string): Promise<PayoutView[]> {
    const payouts = await this.prisma.payout.findMany({
      where: { eventId, ...(ownerId ? ownedWhere('payout', ownerId) : {}) },
      include,
      orderBy: { number: 'asc' },
    });

    return this.present(eventId, payouts);
  }

  /** Checks each statement against the event's current records. */
  async present(
    eventId: string,
    payouts: PayoutWithPrefix[],
  ): Promise<PayoutView[]> {
    if (payouts.length === 0) {
      return [];
    }
    const ledger = await this.loadLedger(this.prisma, eventId);

    return payouts.map((payout) => checked(payout, ledger));
  }

  async createPayout(
    eventId: string,
    data: PayoutCreateInput,
    createdByUserId: string,
    locale: string,
    /** A regenerated slip keeps its fund, archived since or not. */
    { keepsFund = false }: { keepsFund?: boolean } = {},
  ) {
    assertBankAccountAllowed(data.direction, data.bankAccount);

    return this.transaction(async (tx) => {
      // The counter's row lock comes first: every read after it sees the
      // receipts up to `lastReceiptNumber`, none committed in between.
      const number = await nextFinanceNumber(tx, eventId, 'payout');
      const recipient = await this.resolveRecipient(eventId, data);
      const fundId = await this.fundService.resolveFund(eventId, data.fundId, {
        allowArchived: keepsFund,
      });
      const [{ context, lastReceiptNumber }, ledger] = await Promise.all([
        this.statementContext(tx, eventId, locale),
        this.loadLedger(tx, eventId),
      ]);

      // Set here so the statement and the record agree on "as of when".
      const createdAt = new Date();
      const statement = freezeStatement(
        {
          id: '',
          number,
          direction: data.direction,
          amount: data.amount,
          paidOn: data.paidOn ?? null,
          recipientUserId: recipient.userId,
          recipientName: recipient.name,
          createdAt,
        },
        ledger.expenses,
        ledger.payouts,
        lastReceiptNumber,
        context,
      );

      const payout = await tx.payout.create({
        data: {
          eventId,
          number,
          recipientUserId: recipient.userId,
          recipientName: recipient.name,
          direction: data.direction,
          amount: data.amount,
          paidOn: data.paidOn ?? null,
          note: data.note ?? null,
          fundId,
          ...bankAccountColumns(data.bankAccount ?? null),
          statement: statement as unknown as Prisma.InputJsonValue,
          createdByUserId,
          createdAt,
        },
        include,
      });

      await this.audit.created(payoutAuditPolicy, payout);

      // Frozen just now from the same records: current by definition.
      return {
        ...payout,
        outdated: false,
        statementChanges: [],
      } satisfies PayoutView;
    });
  }

  async updatePayout(
    payout: PayoutWithPrefix,
    data: PayoutUpdateInput,
    sessionId: string,
  ): Promise<PayoutView> {
    return this.transaction(async (tx) => {
      const before = await this.lock(tx, payout);
      const bankAccount = changedBankAccount(before, data.bankAccount);
      if (bankAccount !== undefined) {
        assertBankAccountAllowed(before.direction, bankAccount);
        // Locked only if paid before and after: marking it paid with them
        // and unmarking a mistake both work in one save.
        assertBankAccountEditable({
          signature: before.signature,
          paidOn: data.paidOn === null ? null : before.paidOn,
        });
      }
      // A scan may have further pages; a drawn signature is replaced only by
      // removing it first.
      const added = (data.fileIds ?? []).filter(
        (id) => !before.files.some((f) => f.id === id),
      );
      if (added.length > 0) {
        this.assertSignable({ ...before, files: [] });
      }
      if (data.fundId && data.fundId !== before.fundId) {
        await this.fundService.assertAssignable(before.eventId, data.fundId);
      }
      const statement =
        data.locale &&
        data.locale !== readStatement(before.statement).content.locale
          ? await this.restate(tx, before, data.locale)
          : undefined;

      const files = data.fileIds
        ? await this.fileService.syncFilesForOwner(
            tx,
            'payoutId',
            payout.id,
            data.fileIds,
            sessionId,
          )
        : undefined;

      const after = await tx.payout.update({
        where: { id: payout.id },
        data: {
          paidOn: data.paidOn,
          note: data.note,
          fundId: data.fundId,
          ...(bankAccount !== undefined ? bankAccountColumns(bankAccount) : {}),
          ...(statement && {
            statement: statement as unknown as Prisma.InputJsonValue,
          }),
          files,
        },
        include,
      });

      await this.audit.updated(payoutAuditPolicy, before, after);
      // Further pages of a scan are an update. A scan replaced whole is
      // another signed slip; one removed whole takes the signature back.
      const kept = before.files.filter((f) =>
        after.files.some((a) => a.id === f.id),
      );
      if (added.length > 0 && kept.length === 0) {
        await this.audit.recordFor(payoutAuditPolicy, 'signed', after, {
          details: { values: { scans: after.files.length } },
        });
      } else if (before.files.length > 0 && after.files.length === 0) {
        await this.audit.recordFor(payoutAuditPolicy, 'unsigned', after, {
          details: { values: { scans: before.files.length } },
        });
      }

      return { ...after, ...statementState(before) };
    });
  }

  /** The recipient's signature under the statement, as of now. */
  async signPayout(
    payout: PayoutWithPrefix,
    signature: string,
    bankAccountInput?: PayoutBankAccount | null,
  ): Promise<PayoutView> {
    return this.transaction(async (tx) => {
      const before = await this.lock(tx, payout);
      this.assertSignable(before);
      const bankAccount = changedBankAccount(before, bankAccountInput);
      if (bankAccount !== undefined) {
        assertBankAccountAllowed(before.direction, bankAccount);
        assertBankAccountEditable(before);
      }

      const signed = await tx.payout.update({
        where: { id: payout.id },
        data: {
          signature,
          signedAt: new Date(),
          ...(bankAccount !== undefined ? bankAccountColumns(bankAccount) : {}),
        },
        include,
      });

      await this.audit.recordFor(payoutAuditPolicy, 'signed', signed, {
        details:
          bankAccount !== undefined ? { changedFields: ['bankAccount'] } : {},
      });

      return { ...signed, ...statementState(before) };
    });
  }

  /**
   * Takes the signature back, e.g. when the wrong person signed: the drawn
   * one and any scan alike, which is then left for cleanup. Only then can it
   * be signed again.
   */
  async unsignPayout(payout: PayoutWithPrefix): Promise<PayoutView> {
    return this.transaction(async (tx) => {
      const before = await this.lock(tx, payout);
      if (before.signedAt === null && before.files.length === 0) {
        return before;
      }

      // Detached like any removed file: its uploader's session loses it
      // too, so a revoked slip can't be opened or attached elsewhere.
      await tx.file.updateMany({
        where: { payoutId: payout.id },
        data: { payoutId: null, field: null },
      });
      const unsigned = await tx.payout.update({
        where: { id: payout.id },
        data: { signature: null, signedAt: null },
        include,
      });

      await this.audit.recordFor(payoutAuditPolicy, 'unsigned', unsigned, {
        details:
          before.files.length > 0
            ? { values: { scans: before.files.length } }
            : {},
      });

      return { ...unsigned, ...statementState(before) };
    });
  }

  /**
   * A slip in the current wording: replaces a current payout not yet paid
   * with one of the same recipient, direction, amount, note and bank details,
   * under a new number and unsigned. One transaction, so neither is left
   * alone.
   */
  async regeneratePayout(
    payout: PayoutWithPrefix,
    createdByUserId: string,
  ): Promise<PayoutView> {
    return this.transaction(async (tx) => {
      const before = await this.lock(tx, payout);
      if (before.paidOn !== null) {
        throw new ApiError(
          httpStatus.CONFLICT,
          'A paid payout stays; a correction is settled by a new payout.',
          { code: 'PAYOUT_ALREADY_PAID' },
        );
      }
      // Its figures changed, so the same amount may be wrong.
      if (before.outdated) {
        throw new ApiError(
          httpStatus.CONFLICT,
          'The statement is outdated; delete the payout and create a new one.',
          { code: 'PAYOUT_STATEMENT_OUTDATED' },
        );
      }

      await this.deletePayout(before);

      // In the slip's language, not the language of whoever regenerates it.
      return this.createPayout(
        before.eventId,
        {
          recipientUserId: before.recipientUserId,
          recipientName: before.recipientName,
          direction: before.direction,
          amount: before.amount,
          note: before.note,
          fundId: before.fundId,
          bankAccount: readBankAccount(before),
        },
        createdByUserId,
        readStatement(before.statement).content.locale,
        { keepsFund: true },
      );
    });
  }

  /**
   * The statement in another language. What was signed stays as signed, and
   * an outdated one would come out with other figures.
   */
  private async restate(
    tx: PrismaTransaction,
    payout: PayoutWithPrefix,
    locale: string,
  ) {
    if (payout.signature !== null || payout.files.length > 0) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'A signed statement keeps the language it was signed in.',
        { code: 'PAYOUT_STATEMENT_SIGNED' },
      );
    }
    const [{ context }, ledger] = await Promise.all([
      this.statementContext(tx, payout.eventId, locale),
      this.loadLedger(tx, payout.eventId),
    ]);
    if (isStatementOutdated(payout, ledger.expenses, ledger.payouts)) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'The statement is outdated; delete the payout and create a new one.',
        { code: 'PAYOUT_STATEMENT_OUTDATED' },
      );
    }

    return restateStatement(payout, ledger.expenses, ledger.payouts, context);
  }

  /** What a statement is written with, besides the records it lists. */
  private async statementContext(
    tx: PrismaTransaction,
    eventId: string,
    locale: string,
  ): Promise<{ context: StatementContext; lastReceiptNumber: number }> {
    const [event, finance, categories] = await Promise.all([
      tx.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { name: true, organizer: true, currency: true, timezone: true },
      }),
      tx.eventFinance.findUniqueOrThrow({
        where: { eventId },
        select: { payoutNumberPrefix: true, lastReceiptNumber: true },
      }),
      tx.financeCategory.findMany({
        where: { eventId, kind: 'EXPENSE' },
        select: { id: true, parentId: true, name: true, position: true },
      }),
    ]);

    return {
      context: {
        locale,
        currency: event.currency,
        timezone: event.timezone,
        payoutNumberPrefix: finance.payoutNumberPrefix,
        eventName: event.name,
        organizer: event.organizer,
        categories,
      },
      lastReceiptNumber: finance.lastReceiptNumber,
    };
  }

  async deletePayout(payout: PayoutWithPrefix) {
    await this.transaction(async (tx) => {
      await tx.payout.delete({ where: { id: payout.id } });
      await this.audit.deleted(payoutAuditPolicy, payout);
    });
  }

  /**
   * Nobody confirms figures that no longer hold, and a signature is replaced
   * only by removing it first.
   */
  private assertSignable(payout: PayoutView) {
    if (payout.signedAt !== null || payout.files.length > 0) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'The payout is already signed; remove the signature first.',
        { code: 'PAYOUT_ALREADY_SIGNED' },
      );
    }
    if (payout.outdated) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'The statement is outdated and can no longer be signed.',
        { code: 'PAYOUT_STATEMENT_OUTDATED' },
      );
    }
  }

  /**
   * The payout as it is now, its row locked until the transaction ends: two
   * signatures (or a signature and a scan) can't both pass the check.
   */
  private async lock(
    tx: PrismaTransaction,
    payout: PayoutWithPrefix,
  ): Promise<PayoutView> {
    await tx.$queryRaw`SELECT id FROM payouts WHERE id = ${payout.id} FOR UPDATE`;
    const current = await tx.payout.findUniqueOrThrow({
      where: { id: payout.id },
      include,
    });
    const ledger = await this.loadLedger(tx, payout.eventId);

    return checked(current, ledger);
  }

  private async loadLedger(
    db: PrismaTransaction,
    eventId: string,
  ): Promise<Ledger> {
    const [expenses, payouts] = await Promise.all([
      db.expense.findMany({
        where: { eventId },
        select: statementExpenseSelect,
      }),
      db.payout.findMany({ where: { eventId }, select: statementPayoutSelect }),
    ]);

    return { expenses, payouts };
  }

  /** A payout always goes to someone; event funds are the other side. */
  private async resolveRecipient(eventId: string, data: PayoutCreateInput) {
    const party = await this.partyService.resolveParty(eventId, {
      userId: data.recipientUserId,
      name: data.recipientName,
    });

    if (!party.name) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'A payout needs a recipient.',
        {
          code: 'PAYOUT_RECIPIENT_REQUIRED',
        },
      );
    }

    return { userId: party.userId, name: party.name };
  }
}

interface Ledger {
  expenses: StatementExpense[];
  payouts: StatementPayout[];
}

function checked(payout: PayoutWithPrefix, ledger: Ledger): PayoutView {
  return {
    ...payout,
    outdated: isStatementOutdated(payout, ledger.expenses, ledger.payouts),
    statementChanges: statementWordingChanges(payout, ledger.expenses),
  };
}

/** Its own date, note, files and signature aren't on its statement. */
function statementState(
  payout: PayoutView,
): Pick<PayoutView, 'outdated' | 'statementChanges'> {
  return {
    outdated: payout.outdated,
    statementChanges: payout.statementChanges,
  };
}

/** Signed on screen, they were confirmed with it; paid, the money went there. */
export function isBankAccountLocked(
  payout: Pick<Payout, 'signature' | 'paidOn'>,
): boolean {
  return payout.signature !== null || payout.paidOn !== null;
}

/** `undefined` when nothing changes: resending the same details is no edit. */
function changedBankAccount(
  payout: Payout,
  input: PayoutBankAccount | null | undefined,
): PayoutBankAccount | null | undefined {
  if (input === undefined) {
    return undefined;
  }
  const current = readBankAccount(payout);
  const same =
    current?.holder === input?.holder &&
    current?.iban === input?.iban &&
    current?.bic === input?.bic;

  return same ? undefined : input;
}

/** Money handed back goes to the event's account, never the person's. */
function assertBankAccountAllowed(
  direction: PayoutDirection,
  bankAccount: PayoutBankAccount | null | undefined,
) {
  if (direction === 'IN' && bankAccount) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      'Only payouts to a person take bank details.',
      { code: 'PAYOUT_BANK_DETAILS_DIRECTION' },
    );
  }
}

function assertBankAccountEditable(
  payout: Pick<Payout, 'signature' | 'paidOn'>,
) {
  if (isBankAccountLocked(payout)) {
    throw new ApiError(
      httpStatus.CONFLICT,
      'The bank details are locked by the signature or the payment.',
      { code: 'PAYOUT_BANK_DETAILS_LOCKED' },
    );
  }
}
