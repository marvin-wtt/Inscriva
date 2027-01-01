import {
  bankAccountColumns,
  readBankAccount,
} from '#app/finance/finance.bank-account';
import type { File, Payout } from '#core/database/models';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import { inject, injectable } from 'inversify';
import { ownedBy } from '#core/permission/ownership';
import type { JsonValue } from '@prisma/orm-framework/contract/types';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import { AuditService } from '#app/audit/audit.service';
import { FileService } from '#app/file/file.service';
import { FinancePartyService } from '#app/finance/finance-party.service';
import { FinanceFundService } from '#app/financeFund/finance-fund.service';
import { nextFinanceNumber } from '#app/finance/finance.sequence';
import { payoutAuditPolicy } from '#app/payout/payout.audit';
import {
  type FrozenStatement,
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

const payouts = () =>
  models()
    .Payout.include('finance')
    .include('createdBy', (user) => user.select('name'))
    .include('files', (files) => files.orderBy((file) => file.id.asc()));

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
export class PayoutService {
  constructor(
    @inject(AuditService) private readonly audit: AuditService,
    @inject(FileService) private readonly fileService: FileService,
    @inject(FinancePartyService)
    private readonly partyService: FinancePartyService,
    @inject(FinanceFundService)
    private readonly fundService: FinanceFundService,
  ) {}

  async getPayoutById(eventId: string, id: string) {
    return payouts().where({ id, eventId }).first();
  }

  /** Not scoped to an event: for the file guard, which starts from a file. */
  async findPayout(id: string) {
    return payouts().where({ id }).first();
  }

  /** With `ownerId`, only the payouts that person owns. */
  async queryPayouts(eventId: string, ownerId?: string): Promise<PayoutView[]> {
    const records = await payouts()
      .where({ eventId })
      .with((rows) => ownerId && rows.where(ownedBy('payout', ownerId)))
      .orderBy((payout) => payout.number.asc())
      .all();

    return this.present(eventId, records);
  }

  /** Checks each statement against the event's current records. */
  async present(
    eventId: string,
    records: PayoutWithPrefix[],
  ): Promise<PayoutView[]> {
    if (records.length === 0) {
      return [];
    }
    const ledger = await this.loadLedger(eventId);

    return records.map((payout) => checked(payout, ledger));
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

    return ormTransaction(async () => {
      // The counter's row lock comes first: every read after it sees the
      // receipts up to `lastReceiptNumber`, none committed in between.
      const number = await nextFinanceNumber(eventId, 'payout');
      const recipient = await this.resolveRecipient(eventId, data);
      const fundId = await this.fundService.resolveFund(eventId, data.fundId, {
        allowArchived: keepsFund,
      });
      const { context, lastReceiptNumber } = await this.statementContext(
        eventId,
        locale,
      );
      const ledger = await this.loadLedger(eventId);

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

      const payout = await payouts().create({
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
        statement: stored(statement),
        createdByUserId,
        createdAt,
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
    return ormTransaction(async () => {
      const before = await this.lock(payout);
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
          ? await this.restate(before, data.locale)
          : undefined;

      if (data.fileIds) {
        await this.fileService.syncUploads(
          'payoutId',
          payout.id,
          data.fileIds,
          sessionId,
        );
      }

      const after = found(
        await payouts()
          .where({ id: payout.id })
          .updateFirst({
            paidOn: data.paidOn,
            note: data.note,
            fundId: data.fundId,
            ...(bankAccount !== undefined
              ? bankAccountColumns(bankAccount)
              : {}),
            ...(statement && { statement: stored(statement) }),
          }),
      );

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
    return ormTransaction(async () => {
      const before = await this.lock(payout);
      this.assertSignable(before);
      const bankAccount = changedBankAccount(before, bankAccountInput);
      if (bankAccount !== undefined) {
        assertBankAccountAllowed(before.direction, bankAccount);
        assertBankAccountEditable(before);
      }

      const signed = found(
        await payouts()
          .where({ id: payout.id })
          .updateFirst({
            signature,
            signedAt: new Date(),
            ...(bankAccount !== undefined
              ? bankAccountColumns(bankAccount)
              : {}),
          }),
      );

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
    return ormTransaction(async () => {
      const before = await this.lock(payout);
      if (before.signedAt === null && before.files.length === 0) {
        return before;
      }

      // Detached like any removed file: its uploader's session loses it
      // too, so a revoked slip can't be opened or attached elsewhere.
      await models()
        .File.where({ payoutId: payout.id })
        .updateAndCount({ payoutId: null, field: null });
      const unsigned = found(
        await payouts()
          .where({ id: payout.id })
          .updateFirst({ signature: null, signedAt: null }),
      );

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
    return ormTransaction(async () => {
      // Before the payout, as deleting the event does: `createPayout` takes a
      // number from it.
      await models()
        .EventFinance.select('eventId')
        .where({ eventId: payout.eventId })
        .forUpdate()
        .first();
      const before = await this.lock(payout);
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
  private async restate(payout: PayoutWithPrefix, locale: string) {
    if (payout.signature !== null || payout.files.length > 0) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'A signed statement keeps the language it was signed in.',
        { code: 'PAYOUT_STATEMENT_SIGNED' },
      );
    }
    const { context } = await this.statementContext(payout.eventId, locale);
    const ledger = await this.loadLedger(payout.eventId);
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
    eventId: string,
    locale: string,
  ): Promise<{ context: StatementContext; lastReceiptNumber: number }> {
    const event = found(
      await models()
        .Event.select('name', 'organizer', 'currency', 'timezone')
        .where({ id: eventId })
        .first(),
    );
    const finance = found(
      await models()
        .EventFinance.select('payoutNumberPrefix', 'lastReceiptNumber')
        .where({ eventId })
        .first(),
    );
    const categories = await models()
      .FinanceCategory.select('id', 'parentId', 'name', 'position')
      .where({ eventId, kind: 'EXPENSE' })
      .all();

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
    await ormTransaction(async () => {
      found(await models().Payout.where({ id: payout.id }).deleteFirst());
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
  private async lock(payout: PayoutWithPrefix): Promise<PayoutView> {
    await models()
      .Payout.select('id')
      .where({ id: payout.id })
      .forUpdate()
      .first();
    const current = found(await payouts().where({ id: payout.id }).first());
    const ledger = await this.loadLedger(payout.eventId);

    return checked(current, ledger);
  }

  private async loadLedger(eventId: string): Promise<Ledger> {
    return {
      expenses: await models().Expense.where({ eventId }).all(),
      payouts: await models()
        .Payout.select(
          'id',
          'number',
          'direction',
          'amount',
          'paidOn',
          'recipientUserId',
          'recipientName',
          'createdAt',
        )
        .where({ eventId })
        .all(),
    };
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

/** As the JSON column takes it. */
function stored(statement: FrozenStatement) {
  return statement as unknown as JsonValue;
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
