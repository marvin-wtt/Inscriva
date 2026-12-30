import { and, or } from '@prisma/orm-postgres/orm-client';
import type { File, Income } from '#generated/prisma/client';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import { inject, injectable } from 'inversify';
import { AuditService } from '#app/audit/audit.service';
import { FileService } from '#app/file/file.service';
import { FinanceCategoryService } from '#app/financeCategory/finance-category.service';
import { FinanceFundService } from '#app/financeFund/finance-fund.service';
import { incomeAuditPolicy } from '#app/income/income.audit';
import { nextFinanceNumber } from '#app/finance/finance.sequence';
import { DEFAULT_RECORD_RETENTION_YEARS } from '#app/payment/payment.service';

export type IncomeView = Income & {
  finance: { incomeNumberPrefix: string };
  files: File[];
};

export interface IncomeWriteData {
  amount?: number | undefined;
  originalAmount?: number | null | undefined;
  originalCurrency?: string | null | undefined;
  receivedOn?: string | null | undefined;
  description?: string | undefined;
  payerName?: string | null | undefined;
  categoryId?: string | null | undefined;
  fundId?: string | undefined;
  fileIds?: string[] | undefined;
}

const incomes = () =>
  models()
    .Income.include('finance')
    .include('files', (files) => files.orderBy((file) => file.id.asc()));

@injectable()
export class IncomeService {
  constructor(
    @inject(AuditService) private readonly audit: AuditService,
    @inject(FileService) private readonly fileService: FileService,
    @inject(FinanceCategoryService)
    private readonly categoryService: FinanceCategoryService,
    @inject(FinanceFundService)
    private readonly fundService: FinanceFundService,
  ) {}

  async getIncomeById(eventId: string, id: string) {
    return incomes().where({ id, eventId }).first();
  }

  /** Not scoped to an event: for the file guard, which starts from a file. */
  async findIncome(id: string) {
    return incomes().where({ id }).first();
  }

  async queryIncomes(eventId: string) {
    return incomes()
      .where({ eventId })
      .orderBy((income) => income.number.asc())
      .all();
  }

  async createIncome(
    eventId: string,
    data: IncomeWriteData & { amount: number; description: string },
    createdByUserId: string,
    sessionId: string,
  ) {
    return ormTransaction(async () => {
      if (data.categoryId) {
        await this.categoryService.assertAssignable(
          eventId,
          data.categoryId,
          'INCOME',
        );
      }

      const fundId = await this.fundService.resolveFund(eventId, data.fundId);
      const number = await nextFinanceNumber(eventId, 'income');

      const { id } = await models().Income.create({
        eventId,
        number,
        amount: data.amount,
        originalAmount: data.originalAmount ?? null,
        originalCurrency: data.originalCurrency ?? null,
        receivedOn: data.receivedOn ?? null,
        description: data.description,
        payerName: data.payerName ?? null,
        categoryId: data.categoryId ?? null,
        fundId,
        createdByUserId,
      });
      await this.fileService.assignUploads(
        'incomeId',
        id,
        data.fileIds ?? [],
        sessionId,
      );
      const income = found(await incomes().where({ id }).first());

      await this.audit.created(incomeAuditPolicy, income);

      return income;
    });
  }

  async updateIncome(
    income: IncomeView,
    data: IncomeWriteData,
    sessionId: string,
  ) {
    return ormTransaction(async () => {
      if (data.categoryId && data.categoryId !== income.categoryId) {
        await this.categoryService.assertAssignable(
          income.eventId,
          data.categoryId,
          'INCOME',
        );
      }
      if (data.fundId && data.fundId !== income.fundId) {
        await this.fundService.assertAssignable(income.eventId, data.fundId);
      }

      if (data.fileIds) {
        await this.fileService.syncUploads(
          'incomeId',
          income.id,
          data.fileIds,
          sessionId,
        );
      }

      const after = found(
        await incomes().where({ id: income.id }).updateFirst({
          amount: data.amount,
          originalAmount: data.originalAmount,
          originalCurrency: data.originalCurrency,
          receivedOn: data.receivedOn,
          description: data.description,
          payerName: data.payerName,
          categoryId: data.categoryId,
          fundId: data.fundId,
        }),
      );

      await this.audit.updated(incomeAuditPolicy, income, after);

      return after;
    });
  }

  /**
   * Clears the payer's name — a donor may be a private person — once the
   * accounting retention period has passed, counted from the end of the year
   * it arrived (or was recorded, if it never did). The amounts stay.
   */
  async clearExpiredPayerNames(
    now = new Date(),
    years = DEFAULT_RECORD_RETENTION_YEARS,
  ): Promise<number> {
    const year = now.getUTCFullYear() - years;
    const cutoff = `${year.toString()}-01-01`;

    return models()
      .Income.where((income) =>
        and(
          income.payerName.isNotNull(),
          or(
            income.receivedOn.lt(cutoff),
            and(
              income.receivedOn.isNull(),
              income.createdAt.lt(new Date(`${cutoff}T00:00:00Z`)),
            ),
          ),
        ),
      )
      .updateAndCount({ payerName: null });
  }

  async deleteIncome(income: IncomeView) {
    await ormTransaction(async () => {
      found(await models().Income.where({ id: income.id }).deleteFirst());
      await this.audit.deleted(incomeAuditPolicy, income);
    });
  }
}
