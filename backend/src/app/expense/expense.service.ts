import type { Expense, File } from '#generated/prisma/client';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import { inject, injectable } from 'inversify';
import { optionalFilters } from '@prisma/orm-postgres/orm-client';
import { ownedBy } from '#core/permission/ownership';
import { AuditService } from '#app/audit/audit.service';
import { FileService } from '#app/file/file.service';
import { FinanceCategoryService } from '#app/financeCategory/finance-category.service';
import { FinancePartyService } from '#app/finance/finance-party.service';
import { FinanceFundService } from '#app/financeFund/finance-fund.service';
import { expenseAuditPolicy } from '#app/expense/expense.audit';
import { nextFinanceNumber } from '#app/finance/finance.sequence';
import { toDateString } from '#utils/date';
import type { ExpenseType } from '@inscriva/common/entities';

export type ExpenseWithFiles = Expense & { files: File[] };

export interface ExpenseFilter {
  categoryId?: string | undefined;
  paidByUserId?: string | undefined;
  paidByName?: string | undefined;
  missingFile?: boolean | undefined;
  /** Limits the list to the expenses this user owns. */
  ownerId?: string | undefined;
}

export interface ExpenseWriteData {
  type?: ExpenseType | undefined;
  amount?: number | undefined;
  originalAmount?: number | null | undefined;
  originalCurrency?: string | null | undefined;
  date?: string | null | undefined;
  paidOn?: string | null | undefined;
  description?: string | undefined;
  vendor?: string | null | undefined;
  categoryId?: string | null | undefined;
  paidByUserId?: string | null | undefined;
  paidByName?: string | null | undefined;
  fundId?: string | null | undefined;
  fileIds?: string[] | undefined;
}

const expenses = () =>
  models().Expense.include('files', (files) =>
    files.orderBy((file) => file.id.asc()),
  );

@injectable()
export class ExpenseService {
  constructor(
    @inject(AuditService) private readonly audit: AuditService,
    @inject(FileService) private readonly fileService: FileService,
    @inject(FinanceCategoryService)
    private readonly categoryService: FinanceCategoryService,
    @inject(FinancePartyService)
    private readonly partyService: FinancePartyService,
    @inject(FinanceFundService)
    private readonly fundService: FinanceFundService,
  ) {}

  async getExpenseById(eventId: string, id: string) {
    return expenses().where({ id, eventId }).first();
  }

  /** Not scoped to an event: for the file guard, which starts from a file. */
  async findExpense(id: string) {
    return expenses().where({ id }).first();
  }

  async queryExpenses(eventId: string, filter: ExpenseFilter = {}) {
    const { categoryId, paidByUserId, missingFile, ownerId } = filter;
    const paidByName = paidByUserId ? undefined : filter.paidByName;

    return expenses()
      .where({ eventId })
      .with(optionalFilters({ categoryId, paidByUserId, paidByName }))
      .with(
        (rows) =>
          missingFile === true && rows.where((expense) => expense.files.none()),
      )
      .with((rows) => ownerId && rows.where(ownedBy('expense', ownerId)))
      .orderBy((expense) => expense.receiptNumber.asc())
      .all();
  }

  async createExpense(
    eventId: string,
    data: ExpenseWriteData & {
      amount: number;
      description: string;
    },
    createdByUserId: string,
    sessionId: string,
  ) {
    return ormTransaction(async () => {
      if (data.categoryId) {
        await this.categoryService.assertAssignable(
          eventId,
          data.categoryId,
          'EXPENSE',
        );
      }
      const payer = await this.partyService.resolveParty(eventId, {
        userId: data.paidByUserId,
        name: data.paidByName,
      });
      const fundId = isPerson(payer)
        ? null
        : await this.fundService.resolveFund(eventId, data.fundId);

      const receiptNumber = await nextFinanceNumber(eventId, 'receipt');

      const { id } = await models().Expense.create({
        eventId,
        receiptNumber,
        type: data.type ?? 'EXPENSE',
        amount: data.amount,
        originalAmount: data.originalAmount ?? null,
        originalCurrency: data.originalCurrency ?? null,
        date: data.date ?? null,
        // Unless said otherwise, paid when the receipt was issued.
        paidOn:
          data.paidOn === undefined
            ? (data.date ?? toDateString(new Date()))
            : data.paidOn,
        description: data.description,
        vendor: data.vendor ?? null,
        categoryId: data.categoryId ?? null,
        paidByUserId: payer.userId,
        paidByName: payer.name,
        fundId,
        createdByUserId,
      });
      await this.fileService.assignUploads(
        'expenseId',
        id,
        data.fileIds ?? [],
        sessionId,
      );
      const expense = found(await expenses().where({ id }).first());

      await this.audit.created(expenseAuditPolicy, expense);

      return expense;
    });
  }

  async updateExpense(
    expense: ExpenseWithFiles,
    data: ExpenseWriteData,
    sessionId: string,
  ) {
    return ormTransaction(async () => {
      if (data.categoryId && data.categoryId !== expense.categoryId) {
        await this.categoryService.assertAssignable(
          expense.eventId,
          data.categoryId,
          'EXPENSE',
        );
      }

      const payerChanged =
        data.paidByUserId !== undefined || data.paidByName !== undefined;
      const payer = payerChanged
        ? await this.resolveChangedPayer(expense, data)
        : undefined;
      const fundId = await this.resolveChangedFund(
        expense,
        payer ?? { userId: expense.paidByUserId, name: expense.paidByName },
        data.fundId,
      );

      if (data.fileIds) {
        await this.fileService.syncUploads(
          'expenseId',
          expense.id,
          data.fileIds,
          sessionId,
        );
      }

      const after = found(
        await expenses().where({ id: expense.id }).updateFirst({
          type: data.type,
          amount: data.amount,
          originalAmount: data.originalAmount,
          originalCurrency: data.originalCurrency,
          date: data.date,
          paidOn: data.paidOn,
          description: data.description,
          vendor: data.vendor,
          categoryId: data.categoryId,
          paidByUserId: payer?.userId,
          paidByName: payer?.name,
          fundId,
        }),
      );

      await this.audit.updated(expenseAuditPolicy, expense, after);

      return after;
    });
  }

  async deleteExpense(expense: ExpenseWithFiles) {
    await ormTransaction(async () => {
      found(await models().Expense.where({ id: expense.id }).deleteFirst());
      await this.audit.deleted(expenseAuditPolicy, expense);
    });
  }

  /**
   * The fund behind an expense nobody paid in person. One archived since stays
   * when it is kept; a new one must be active.
   */
  private async resolveChangedFund(
    expense: Expense,
    payer: { userId: string | null; name: string | null },
    fundId: string | null | undefined,
  ) {
    if (isPerson(payer)) {
      return null;
    }
    const wanted = fundId === undefined ? expense.fundId : fundId;
    if (wanted && wanted === expense.fundId) {
      return wanted;
    }

    return this.fundService.resolveFund(expense.eventId, wanted);
  }

  /**
   * A manager who has since left keeps their snapshot when the payer is sent
   * back unchanged; picking someone anew must be a current manager.
   */
  private async resolveChangedPayer(expense: Expense, data: ExpenseWriteData) {
    const userId =
      data.paidByUserId !== undefined
        ? data.paidByUserId
        : expense.paidByUserId;
    if (userId && userId === expense.paidByUserId) {
      return { userId, name: expense.paidByName };
    }
    // Saved as typed: not re-matched, so an edit doesn't move it elsewhere.
    if (
      !userId &&
      !expense.paidByUserId &&
      data.paidByName === expense.paidByName
    ) {
      return { userId: null, name: expense.paidByName };
    }

    return this.partyService.resolveParty(expense.eventId, {
      userId,
      name: data.paidByName,
    });
  }
}

function isPerson(payer: { userId: string | null; name: string | null }) {
  return payer.userId !== null || payer.name !== null;
}
