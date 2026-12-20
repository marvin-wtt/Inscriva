import type { Request, Response } from 'express';
import { inject, injectable } from 'inversify';
import { BaseController } from '#core/base/BaseController';
import { ReceiptScanService } from '#app/receiptScan/receipt-scan.service';
import {
  ReceiptScanResultResource,
  ReceiptScanStatusResource,
} from '#app/receiptScan/receipt-scan.resource';
import validator from '#app/receiptScan/receipt-scan.validation';

@injectable()
export class ReceiptScanController extends BaseController {
  constructor(
    @inject(ReceiptScanService)
    private readonly receiptScanService: ReceiptScanService,
  ) {
    super();
  }

  async status(req: Request, res: Response) {
    await req.validate(validator.status);
    const event = req.modelOrFail('event');

    res.resource(
      new ReceiptScanStatusResource({
        available: await this.receiptScanService.isAvailableFor(event),
      }),
    );
  }

  async scan(req: Request, res: Response) {
    const {
      body: { fileId },
    } = await req.validate(validator.scan);
    const event = req.modelOrFail('event');

    const result = await this.receiptScanService.scanFile(
      event,
      fileId,
      req.sessionId,
    );

    res.resource(new ReceiptScanResultResource(result));
  }
}
