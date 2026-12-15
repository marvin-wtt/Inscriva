import type { File, FundTransfer, Prisma } from '#generated/prisma/client';
import { BaseService } from '#core/base/BaseService';
import { inject, injectable } from 'inversify';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import { AuditService } from '#app/audit/audit.service';
import { FileService } from '#app/file/file.service';
import { FinanceFundService } from '#app/financeFund/finance-fund.service';
import { fundTransferAuditPolicy } from '#app/fundTransfer/fund-transfer.audit';
import { nextFinanceNumber } from '#app/finance/finance.sequence';

export type FundTransferView = FundTransfer & {
  finance: { transferNumberPrefix: string };
  createdBy: { name: string } | null;
  files: File[];
};

export interface FundTransferWriteData {
  fromFundId?: string | undefined;
  toFundId?: string | undefined;
  amount?: number | undefined;
  transferredOn?: string | null | undefined;
  note?: string | null | undefined;
  locale?: string | undefined;
  fileIds?: string[] | undefined;
}

const include = {
  finance: { select: { transferNumberPrefix: true } },
  createdBy: { select: { name: true } },
  files: { orderBy: { id: 'asc' } },
} as const satisfies Prisma.FundTransferInclude;

@injectable()
export class FundTransferService extends BaseService {
  constructor(
    @inject(AuditService) private readonly audit: AuditService,
    @inject(FileService) private readonly fileService: FileService,
    @inject(FinanceFundService)
    private readonly fundService: FinanceFundService,
  ) {
    super();
  }

  async getTransferById(eventId: string, id: string) {
    return this.prisma.fundTransfer.findFirst({
      where: { id, eventId },
      include,
    });
  }

  /** Not scoped to an event: for the file guard, which starts from a file. */
  async findTransfer(id: string) {
    return this.prisma.fundTransfer.findUnique({ where: { id }, include });
  }

  async queryTransfers(eventId: string) {
    return this.prisma.fundTransfer.findMany({
      where: { eventId },
      include,
      orderBy: { number: 'asc' },
    });
  }

  async createTransfer(
    eventId: string,
    data: Required<
      Pick<
        FundTransferWriteData,
        'fromFundId' | 'toFundId' | 'amount' | 'transferredOn' | 'locale'
      >
    > &
      FundTransferWriteData,
    createdByUserId: string,
    sessionId: string,
  ) {
    return this.transaction(async (tx) => {
      await this.assertFunds(
        eventId,
        data.fromFundId,
        data.toFundId,
        data.transferredOn,
      );

      const number = await nextFinanceNumber(tx, eventId, 'transfer');

      const transfer = await tx.fundTransfer.create({
        data: {
          eventId,
          number,
          fromFundId: data.fromFundId,
          toFundId: data.toFundId,
          amount: data.amount,
          transferredOn: data.transferredOn,
          note: data.note ?? null,
          locale: data.locale,
          createdByUserId,
          files: data.fileIds?.length
            ? this.fileService.getFileConnectInput(data.fileIds, sessionId)
            : undefined,
        },
        include,
      });

      await this.audit.created(fundTransferAuditPolicy, transfer);

      return transfer;
    });
  }

  async updateTransfer(
    transfer: FundTransferView,
    data: FundTransferWriteData,
    sessionId: string,
  ) {
    return this.transaction(async (tx) => {
      const fromFundId = data.fromFundId ?? transfer.fromFundId;
      const toFundId = data.toFundId ?? transfer.toFundId;
      const transferredOn =
        data.transferredOn !== undefined
          ? data.transferredOn
          : transfer.transferredOn;
      await this.assertFunds(
        transfer.eventId,
        fromFundId,
        toFundId,
        transferredOn,
        // A fund archived since may stay where it was.
        { keep: [transfer.fromFundId, transfer.toFundId] },
      );

      const files = data.fileIds
        ? await this.fileService.syncFilesForOwner(
            tx,
            'fundTransferId',
            transfer.id,
            data.fileIds,
            sessionId,
          )
        : undefined;

      const after = await tx.fundTransfer.update({
        where: { id: transfer.id },
        data: {
          fromFundId: data.fromFundId,
          toFundId: data.toFundId,
          amount: data.amount,
          transferredOn: data.transferredOn,
          note: data.note,
          locale: data.locale,
          files,
        },
        include,
      });

      await this.audit.updated(fundTransferAuditPolicy, transfer, after);

      return after;
    });
  }

  async deleteTransfer(transfer: FundTransferView) {
    await this.transaction(async (tx) => {
      await tx.fundTransfer.delete({ where: { id: transfer.id } });
      await this.audit.deleted(fundTransferAuditPolicy, transfer);
    });
  }

  private async assertFunds(
    eventId: string,
    fromFundId: string,
    toFundId: string,
    transferredOn: string | null,
    options: { keep?: string[] } = {},
  ) {
    if (fromFundId === toFundId) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'A transfer moves money between two different funds.',
        { code: 'FUND_TRANSFER_SAME_FUND' },
      );
    }
    const funds = [];
    for (const fundId of [fromFundId, toFundId]) {
      funds.push(
        await this.fundService.assertAssignable(eventId, fundId, {
          allowArchived: options.keep?.includes(fundId) ?? false,
        }),
      );
    }
    // Only the bank leaves money underway; cash changes hands on the spot.
    if (transferredOn === null && funds.some((f) => f.kind === 'CASH')) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'A cash transfer happens as it is recorded and needs its date.',
        { code: 'FUND_TRANSFER_CASH_UNDATED' },
      );
    }
  }
}
