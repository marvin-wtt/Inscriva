import type { File, FundTransfer } from '#generated/prisma/client';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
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

const transfers = () =>
  models()
    .FundTransfer.include('finance')
    .include('createdBy', (user) => user.select('name'))
    .include('files', (files) => files.orderBy((file) => file.id.asc()));

@injectable()
export class FundTransferService {
  constructor(
    @inject(AuditService) private readonly audit: AuditService,
    @inject(FileService) private readonly fileService: FileService,
    @inject(FinanceFundService)
    private readonly fundService: FinanceFundService,
  ) {}

  async getTransferById(eventId: string, id: string) {
    return transfers().where({ id, eventId }).first();
  }

  /** Not scoped to an event: for the file guard, which starts from a file. */
  async findTransfer(id: string) {
    return transfers().where({ id }).first();
  }

  async queryTransfers(eventId: string) {
    return transfers()
      .where({ eventId })
      .orderBy((transfer) => transfer.number.asc())
      .all();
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
    return ormTransaction(async () => {
      await this.assertFunds(
        eventId,
        data.fromFundId,
        data.toFundId,
        data.transferredOn,
      );

      const number = await nextFinanceNumber(eventId, 'transfer');

      const { id } = await models().FundTransfer.create({
        eventId,
        number,
        fromFundId: data.fromFundId,
        toFundId: data.toFundId,
        amount: data.amount,
        transferredOn: data.transferredOn,
        note: data.note ?? null,
        locale: data.locale,
        createdByUserId,
      });
      await this.fileService.assignUploads(
        'fundTransferId',
        id,
        data.fileIds ?? [],
        sessionId,
      );
      const transfer = found(await transfers().where({ id }).first());

      await this.audit.created(fundTransferAuditPolicy, transfer);

      return transfer;
    });
  }

  async updateTransfer(
    transfer: FundTransferView,
    data: FundTransferWriteData,
    sessionId: string,
  ) {
    return ormTransaction(async () => {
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

      if (data.fileIds) {
        await this.fileService.syncUploads(
          'fundTransferId',
          transfer.id,
          data.fileIds,
          sessionId,
        );
      }

      const after = found(
        await transfers().where({ id: transfer.id }).updateFirst({
          fromFundId: data.fromFundId,
          toFundId: data.toFundId,
          amount: data.amount,
          transferredOn: data.transferredOn,
          note: data.note,
          locale: data.locale,
        }),
      );

      await this.audit.updated(fundTransferAuditPolicy, transfer, after);

      return after;
    });
  }

  async deleteTransfer(transfer: FundTransferView) {
    await ormTransaction(async () => {
      found(
        await models().FundTransfer.where({ id: transfer.id }).deleteFirst(),
      );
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
