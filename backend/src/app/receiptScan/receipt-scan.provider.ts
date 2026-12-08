/**
 * What a provider read off a receipt, in the receipt's own terms: `total` in
 * major units, `currency` only when the receipt names one.
 */
export interface ScannedReceipt {
  total?: number | undefined;
  currency?: string | undefined;
  /** `YYYY-MM-DD` */
  date?: string | undefined;
  vendor?: string | undefined;
}

/**
 * Base class for receipt-scan providers. Like translation providers, each
 * reads its own credentials from `config.receiptScan.<name>`.
 */
export abstract class ReceiptScanProvider {
  public abstract readonly name: string;

  /** Whether the provider can read a file of this MIME type at all. */
  public abstract supports(mimeType: string): boolean;

  public abstract scan(
    content: Buffer,
    mimeType: string,
  ): Promise<ScannedReceipt>;
}
