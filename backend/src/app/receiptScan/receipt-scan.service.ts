import { inject, injectable } from 'inversify';
import httpStatus from 'http-status';
import type { Event } from '#generated/prisma/client';
import { BaseService } from '#core/base/BaseService';
import ApiError from '#core/router/ApiError';
import config from '#config/index';
import logger from '#core/logger';
import { FileService } from '#app/file/file.service';
import { ReceiptScanProviderFactory } from '#app/receiptScan/receipt-scan.factory';
import type { ReceiptScanProvider } from '#app/receiptScan/receipt-scan.provider';
import { toScanResult } from '#app/receiptScan/receipt-scan.result';
import type { ReceiptScanResult } from '@inscriva/common/entities';

@injectable()
export class ReceiptScanService extends BaseService {
  private readonly provider: ReceiptScanProvider | undefined;

  constructor(@inject(FileService) private readonly fileService: FileService) {
    super();

    this.provider = new ReceiptScanProviderFactory().create(
      config.receiptScan.driver,
    );
    if (this.provider) {
      logger.info(`Using receipt scan provider: ${this.provider.name}`);
    }
  }

  /**
   * Whether the event's expenses can be scanned. Providers have quotas, so
   * this is per event: an organization setting will narrow it here.
   */
  isAvailableFor(_event: Event): boolean {
    return this.provider !== undefined;
  }

  /**
   * Reads one receipt file just uploaded in this session. Files already on
   * an expense are left out: their owner may be someone the requester can't
   * see expenses of.
   */
  async scanFile(
    event: Event,
    fileId: string,
    sessionId: string,
  ): Promise<ReceiptScanResult> {
    const provider = this.provider;
    if (!provider || !this.isAvailableFor(event)) {
      throw new ApiError(
        httpStatus.SERVICE_UNAVAILABLE,
        'Receipt scanning is not available.',
        { code: 'RECEIPT_SCAN_NOT_AVAILABLE', fault: false },
      );
    }

    const file = await this.prisma.file.findFirst({
      where: {
        id: fileId,
        ...this.fileService.getUnreferencedModelArgs(),
        field: sessionId,
      },
    });
    if (!file) {
      throw new ApiError(httpStatus.NOT_FOUND, 'File not found.');
    }

    if (!provider.supports(file.type)) {
      return {};
    }

    const content = await this.fileService.getFileBuffer(file);
    const scanned = await provider.scan(content, file.type);

    return toScanResult(scanned, event.currency);
  }
}
