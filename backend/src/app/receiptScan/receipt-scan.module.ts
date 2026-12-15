import type { AppModule, BindOptions } from '#core/base/AppModule';
import { ReceiptScanService } from '#app/receiptScan/receipt-scan.service';
import { ReceiptScanController } from '#app/receiptScan/receipt-scan.controller';

/** Its routes are the expense router's: a scan is part of capturing one. */
export class ReceiptScanModule implements AppModule {
  bindContainers(options: BindOptions) {
    options.bind(ReceiptScanService).toSelf().inSingletonScope();
    options.bind(ReceiptScanController).toSelf().inSingletonScope();
  }
}
