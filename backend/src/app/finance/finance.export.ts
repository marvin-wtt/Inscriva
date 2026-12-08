import i18n from '#core/i18n/i18n.client';
import type { CellValue, Sheet } from '#utils/spreadsheet';
import { zipPathSegment } from '#utils/zip';
import {
  computeCategoryTotals,
  summarizeIncome,
} from '#app/finance/finance.balances';
import { formatIban, fromMinorUnits, translate } from '@inscriva/common/utils';
import type { Translatable } from '@inscriva/common/entities';
import type { FeeExportPayment } from '#app/payment/payment.service';
import type { FinanceFundBalance } from '@inscriva/common/entities';
import type {
  Expense,
  FinanceCategory,
  FinanceFund,
  File,
  FundTransfer,
  Income,
  Payout,
} from '#generated/prisma/client';

export interface FinanceExportData {
  currency: string;
  payoutNumberPrefix: string;
  incomeNumberPrefix: string;
  transferNumberPrefix: string;
  expenses: (Expense & { files: Pick<File, 'id'>[] })[];
  payouts: Payout[];
  incomes: (Income & { files: Pick<File, 'id'>[] })[];
  categories: FinanceCategory[];
  funds: FinanceFund[];
  fundBalances: FinanceFundBalance[];
  transfers: (FundTransfer & { files: Pick<File, 'id'>[] })[];
  /** Only for those who may see payments. */
  fees?: FeeExportPayment[] | undefined;
}

const MONEY = '#,##0.00';
const DATE = 'yyyy-mm-dd';

/** `YYYY-MM-DD` as a date Excel can sort and sum by. */
function excelDate(date: string): Date;
function excelDate(date: string | null): Date | null;
function excelDate(date: string | null): Date | null {
  return date ? new Date(`${date}T00:00:00Z`) : null;
}

/**
 * Expenses, payouts, income, transfers, funds and category totals as sheets
 * for the treasurer's own tool. Payouts and transfers stay on sheets of their
 * own: they move money, they aren't costs, and a tool importing everything as
 * expenses would count it twice.
 */
export function buildFinanceSheets(
  data: FinanceExportData,
  locale: string,
): Sheet[] {
  const t = i18n.getFixedT(locale, 'finance', 'export');
  const money = (minor: number) => fromMinorUnits(minor, data.currency);
  const name = (value: unknown) =>
    translate(value as Translatable | null, locale) ?? '';

  const categories = new Map(data.categories.map((c) => [c.id, c]));
  const categoryName = (id: string | null) => {
    const category = id ? categories.get(id) : undefined;
    return category ? name(category.name) : '';
  };
  const groupName = (id: string | null) =>
    categoryName((id ? categories.get(id)?.parentId : null) ?? null);
  const funds = new Map(data.funds.map((f) => [f.id, name(f.name)]));
  const fundsById = new Map(data.funds.map((f) => [f.id, f]));
  // Between two accounts the bank moves it; otherwise it is cash.
  const isBankTransfer = (tr: { fromFundId: string; toFundId: string }) =>
    fundsById.get(tr.fromFundId)?.kind !== 'CASH' &&
    fundsById.get(tr.toFundId)?.kind !== 'CASH';
  const fundName = (id: string | null) => (id ? (funds.get(id) ?? '') : '');

  const expenseRows: CellValue[][] = data.expenses.map((e) => [
    e.receiptNumber,
    excelDate(e.date),
    excelDate(e.paidOn),
    t(`value.${e.type}`),
    e.description,
    e.vendor,
    groupName(e.categoryId),
    categoryName(e.categoryId),
    e.paidByName ?? fundName(e.fundId),
    fundName(e.fundId),
    money(e.amount),
    money(e.type === 'REFUND' ? -e.amount : e.amount),
    data.currency,
    e.originalAmount !== null && e.originalCurrency
      ? fromMinorUnits(e.originalAmount, e.originalCurrency)
      : null,
    e.originalCurrency,
    e.files.length,
  ]);

  const expenseTotals = computeCategoryTotals(data.expenses);
  const incomeTotals = summarizeIncome(data.incomes).incomeByCategory;
  const byGroupAndCategory = (a: CellValue[], b: CellValue[]) =>
    String(a[1]).localeCompare(String(b[1])) ||
    String(a[2]).localeCompare(String(b[2]));
  const categoryLabel = (id: string | null) =>
    id ? categoryName(id) : t('value.uncategorized');

  // Each amount column holds one kind only, so no cell changes meaning by row.
  const categoryRows: CellValue[][] = [
    ...expenseTotals
      .map((total): CellValue[] => [
        t('value.kind.EXPENSE'),
        groupName(total.categoryId),
        categoryLabel(total.categoryId),
        money(total.expenses),
        money(total.refunds),
        money(total.total),
        null,
        null,
        total.count,
      ])
      .sort(byGroupAndCategory),
    ...incomeTotals
      .map((total): CellValue[] => [
        t('value.kind.INCOME'),
        groupName(total.categoryId),
        categoryLabel(total.categoryId),
        null,
        null,
        null,
        money(total.received),
        money(total.expected),
        total.count,
      ])
      .sort(byGroupAndCategory),
  ];
  const sum = <T>(totals: T[], pick: (total: T) => number) =>
    money(totals.reduce((acc, total) => acc + pick(total), 0));

  const feeSheets: Sheet[] = data.fees
    ? [feeSheet(data.fees, t, money, fundName)]
    : [];

  return [
    {
      name: t('sheet.expenses'),
      columns: [
        { header: t('column.receiptNumber'), width: 10 },
        { header: t('column.receiptDate'), width: 14, numFmt: DATE },
        { header: t('column.paidOn'), width: 12, numFmt: DATE },
        { header: t('column.type'), width: 12 },
        { header: t('column.description'), width: 32 },
        { header: t('column.vendor'), width: 22 },
        { header: t('column.group'), width: 18 },
        { header: t('column.category'), width: 18 },
        { header: t('column.paidBy'), width: 22 },
        { header: t('column.fund'), width: 18 },
        { header: t('column.amount'), width: 12, numFmt: MONEY },
        { header: t('column.net'), width: 12, numFmt: MONEY },
        { header: t('column.currency'), width: 9 },
        { header: t('column.originalAmount'), width: 14, numFmt: MONEY },
        { header: t('column.originalCurrency'), width: 9 },
        { header: t('column.files'), width: 8 },
      ],
      rows: expenseRows,
    },
    {
      name: t('sheet.payouts'),
      columns: [
        { header: t('column.number'), width: 8 },
        { header: t('column.paidOn'), width: 12, numFmt: DATE },
        { header: t('column.direction'), width: 14 },
        { header: t('column.person'), width: 24 },
        { header: t('column.fund'), width: 18 },
        { header: t('column.amount'), width: 12, numFmt: MONEY },
        { header: t('column.currency'), width: 9 },
        { header: t('column.note'), width: 32 },
        { header: t('column.bankAccountHolder'), width: 24 },
        { header: t('column.iban'), width: 30 },
        { header: t('column.bic'), width: 13 },
      ],
      rows: data.payouts.map((p) => [
        `${data.payoutNumberPrefix}${p.number.toString()}`,
        excelDate(p.paidOn),
        t(`value.${p.direction}`),
        p.recipientName,
        fundName(p.fundId),
        money(p.amount),
        data.currency,
        p.note,
        p.bankAccountHolder,
        p.bankIban ? formatIban(p.bankIban) : null,
        p.bankBic,
      ]),
    },
    {
      name: t('sheet.income'),
      columns: [
        { header: t('column.number'), width: 8 },
        { header: t('column.receivedOn'), width: 12, numFmt: DATE },
        { header: t('column.status'), width: 12 },
        { header: t('column.description'), width: 32 },
        { header: t('column.payer'), width: 22 },
        { header: t('column.group'), width: 18 },
        { header: t('column.category'), width: 18 },
        { header: t('column.fund'), width: 18 },
        { header: t('column.amount'), width: 12, numFmt: MONEY },
        { header: t('column.currency'), width: 9 },
        { header: t('column.originalAmount'), width: 14, numFmt: MONEY },
        { header: t('column.originalCurrency'), width: 9 },
        { header: t('column.files'), width: 8 },
      ],
      rows: data.incomes.map((i) => [
        `${data.incomeNumberPrefix}${i.number.toString()}`,
        excelDate(i.receivedOn),
        t(i.receivedOn ? 'value.received' : 'value.expected'),
        i.description,
        i.payerName,
        groupName(i.categoryId),
        categoryName(i.categoryId),
        fundName(i.fundId),
        money(i.amount),
        data.currency,
        i.originalAmount !== null && i.originalCurrency
          ? fromMinorUnits(i.originalAmount, i.originalCurrency)
          : null,
        i.originalCurrency,
        i.files.length,
      ]),
    },
    ...feeSheets,
    {
      name: t('sheet.transfers'),
      columns: [
        { header: t('column.number'), width: 8 },
        { header: t('column.transferredOn'), width: 14, numFmt: DATE },
        { header: t('column.status'), width: 12 },
        { header: t('column.method'), width: 14 },
        { header: t('column.fromFund'), width: 20 },
        { header: t('column.toFund'), width: 20 },
        { header: t('column.amount'), width: 12, numFmt: MONEY },
        { header: t('column.currency'), width: 9 },
        { header: t('column.note'), width: 32 },
        { header: t('column.files'), width: 8 },
      ],
      rows: data.transfers.map((tr) => [
        `${data.transferNumberPrefix}${tr.number.toString()}`,
        excelDate(tr.transferredOn),
        t(tr.transferredOn ? 'value.transferred' : 'value.toTransfer'),
        t(isBankTransfer(tr) ? 'value.BANK_TRANSFER' : 'value.CASH'),
        fundName(tr.fromFundId),
        fundName(tr.toFundId),
        money(tr.amount),
        data.currency,
        tr.note,
        tr.files.length,
      ]),
    },
    {
      name: t('sheet.funds'),
      columns: [
        { header: t('column.fund'), width: 22 },
        { header: t('column.fundKind'), width: 10 },
        { header: t('column.iban'), width: 28 },
        { header: t('column.opening'), width: 14, numFmt: MONEY },
        { header: t('column.income'), width: 12, numFmt: MONEY },
        { header: t('column.fees'), width: 14, numFmt: MONEY },
        { header: t('column.expenses'), width: 12, numFmt: MONEY },
        { header: t('column.refunds'), width: 12, numFmt: MONEY },
        { header: t('column.paidOut'), width: 12, numFmt: MONEY },
        { header: t('column.paidBack'), width: 12, numFmt: MONEY },
        { header: t('column.transfersOut'), width: 14, numFmt: MONEY },
        { header: t('column.transfersIn'), width: 14, numFmt: MONEY },
        { header: t('column.balance'), width: 12, numFmt: MONEY },
        { header: t('column.currency'), width: 9 },
      ],
      rows: data.fundBalances.map((b) => [
        fundName(b.fundId),
        t(`value.fund.${fundsById.get(b.fundId)?.kind ?? 'ACCOUNT'}`),
        ((iban) => (iban ? formatIban(iban) : null))(
          fundsById.get(b.fundId)?.bankIban,
        ),
        money(b.opening),
        money(b.income),
        money(b.fees),
        money(b.expenses),
        money(b.refunds),
        money(b.paidOut),
        money(b.paidBack),
        money(b.transfersOut),
        money(b.transfersIn),
        money(b.balance),
        data.currency,
      ]),
    },
    {
      name: t('sheet.categories'),
      columns: [
        { header: t('column.kind'), width: 16 },
        { header: t('column.group'), width: 20 },
        { header: t('column.category'), width: 20 },
        { header: t('column.expenses'), width: 12, numFmt: MONEY },
        { header: t('column.refunds'), width: 12, numFmt: MONEY },
        { header: t('column.netExpenses'), width: 14, numFmt: MONEY },
        { header: t('column.received'), width: 12, numFmt: MONEY },
        { header: t('column.expected'), width: 12, numFmt: MONEY },
        { header: t('column.entries'), width: 9 },
      ],
      rows: categoryRows,
      footer: [
        [
          t('value.total'),
          null,
          null,
          sum(expenseTotals, (total) => total.expenses),
          sum(expenseTotals, (total) => total.refunds),
          sum(expenseTotals, (total) => total.total),
          sum(incomeTotals, (total) => total.received),
          sum(incomeTotals, (total) => total.expected),
          data.expenses.length + data.incomes.length,
        ],
      ],
    },
  ];
}

/**
 * Registration fees: a row per payment and per refund, so the sheet adds up
 * to what the event kept. Fees of deleted registrations have no reference.
 */
function feeSheet(
  fees: FeeExportPayment[],
  t: (key: string) => string,
  money: (minor: number) => number,
  fundName: (id: string) => string,
): Sheet {
  const rows = fees.flatMap((payment): CellValue[][] => {
    const reference = payment.registration?.paymentReference ?? null;

    return [
      [
        reference,
        excelDate(payment.paidOn),
        t('value.PAYMENT'),
        payment.payerName,
        t(`value.${payment.method}`),
        fundName(payment.fundId),
        money(payment.amount),
        money(payment.amount),
        payment.currency,
        payment.note,
      ],
      ...payment.refunds.map((refund): CellValue[] => [
        reference,
        excelDate(refund.refundedOn),
        t('value.FEE_REFUND'),
        payment.payerName,
        t(`value.${payment.method}`),
        fundName(payment.fundId),
        money(refund.amount),
        money(-refund.amount),
        payment.currency,
        refund.reason,
      ]),
    ];
  });

  return {
    name: t('sheet.fees'),
    columns: [
      { header: t('column.reference'), width: 12 },
      { header: t('column.date'), width: 12, numFmt: DATE },
      { header: t('column.type'), width: 12 },
      { header: t('column.payer'), width: 24 },
      { header: t('column.method'), width: 14 },
      { header: t('column.fund'), width: 18 },
      { header: t('column.amount'), width: 12, numFmt: MONEY },
      { header: t('column.net'), width: 12, numFmt: MONEY },
      { header: t('column.currency'), width: 9 },
      { header: t('column.note'), width: 32 },
    ],
    rows,
  };
}

/**
 * A receipt's folder in the grouped ZIP: its category's group, or `null`
 * (the root) when it has no group.
 */
export function receiptGroupFolder(
  categories: Pick<FinanceCategory, 'id' | 'parentId' | 'name'>[],
  locale: string,
): (expense: { categoryId: string | null }) => string | null {
  const byId = new Map(categories.map((c) => [c.id, c]));

  return ({ categoryId }) => {
    const parentId = categoryId ? byId.get(categoryId)?.parentId : null;
    const group = parentId ? byId.get(parentId) : undefined;
    if (!group) {
      return null;
    }
    return zipPathSegment(translate(group.name, locale) ?? '', group.id);
  };
}

/**
 * Receipt files named by receipt number, as written on the paper: `017.jpg`,
 * and `017-2.jpg` for a receipt's further pages, optionally inside a folder.
 */
export function receiptFileNames<
  E extends { receiptNumber: number; files: { originalName: string }[] },
>(
  expenses: E[],
  folder?: (expense: E) => string | null,
): { file: E['files'][number]; name: string }[] {
  const width = Math.max(
    3,
    ...expenses.map((e) => e.receiptNumber.toString().length),
  );

  return expenses.flatMap((expense) => {
    const name = folder?.(expense);
    const prefix = name ? `${name}/` : '';
    return expense.files.map((file, index) => {
      const extension = /\.[a-z0-9]{1,8}$/i.exec(file.originalName)?.[0] ?? '';
      const number = expense.receiptNumber.toString().padStart(width, '0');
      const suffix = index === 0 ? '' : `-${(index + 1).toString()}`;
      return {
        file,
        name: `${prefix}${number}${suffix}${extension.toLowerCase()}`,
      };
    });
  });
}

/** A transfer's documents named by its label, after the receipts: `T3.pdf`, `T3-2.jpg`. */
export function transferFileNames<
  T extends { number: number; files: { originalName: string }[] },
>(
  transfers: T[],
  prefix: string,
  locale: string,
): { file: T['files'][number]; name: string }[] {
  // A folder of their own: a prefix of digits would match receipt names.
  const folder = zipPathSegment(
    i18n.getFixedT(locale, 'finance', 'export')('sheet.transfers'),
    'transfers',
  );

  return transfers.flatMap((transfer) =>
    transfer.files.map((file, index) => {
      const extension = /\.[a-z0-9]{1,8}$/i.exec(file.originalName)?.[0] ?? '';
      const suffix = index === 0 ? '' : `-${(index + 1).toString()}`;
      return {
        file,
        name: `${folder}/${zipPathSegment(
          `${prefix}${transfer.number.toString()}${suffix}${extension.toLowerCase()}`,
          transfer.number.toString(),
        )}`,
      };
    }),
  );
}

export function exportFileName(locale: string, extension: string): string {
  const base = i18n.getFixedT(locale, 'finance', 'export')('file');
  return `${base}-${new Date().toISOString().slice(0, 10)}.${extension}`;
}
