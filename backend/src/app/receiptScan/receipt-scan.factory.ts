import type { ReceiptScanProvider } from '#app/receiptScan/receipt-scan.provider';
import { AzureDocumentIntelligenceProvider } from '#app/receiptScan/providers/azure-document-intelligence.provider';

export class ReceiptScanProviderFactory {
  private providers: Partial<Record<string, new () => ReceiptScanProvider>> = {
    azure: AzureDocumentIntelligenceProvider,
  };

  create(driver: string | undefined): ReceiptScanProvider | undefined {
    if (!driver) {
      return undefined;
    }

    const cls = this.providers[driver];

    return cls ? new cls() : undefined;
  }
}
