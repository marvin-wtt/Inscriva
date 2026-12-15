import DocumentIntelligence, {
  type AnalyzedDocumentOutput,
  type GetLongRunningPollerOptions,
  type AnalyzeOperationOutput,
  type DocumentFieldOutput,
  type DocumentIntelligenceClient,
  getLongRunningPoller,
  isUnexpected,
} from '@azure-rest/ai-document-intelligence';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import config from '#config/index';
import logger from '#core/logger';
import {
  ReceiptScanProvider,
  type ScannedReceipt,
} from '#app/receiptScan/receipt-scan.provider';

/** Below this, a field is more likely misread than read; the user types it. */
export const MIN_CONFIDENCE = 0.5;

/**
 * A cap, not a need: every page counts against the quota, and a document
 * attached by mistake could have dozens. Enough for a long invoice.
 */
const PAGES = '1-3';

/** Per analysis, polling included; a receipt usually takes a few seconds. */
const TIMEOUT_MS = 30_000;

/** Refusals about the service itself; any other 4xx is about the document. */
const SERVICE_STATUSES = new Set(['401', '403', '408', '429']);

/** A failed analysis' code when the document, not the service, was at fault. */
const DOCUMENT_ERROR = 'InvalidRequest';

/** A prebuilt model and the names it gives the fields we read. */
export interface PrebuiltModel {
  id: string;
  total: string;
  date: string;
  vendor: string;
}

export const RECEIPT_MODEL: PrebuiltModel = {
  id: 'prebuilt-receipt',
  total: 'Total',
  date: 'TransactionDate',
  vendor: 'MerchantName',
};

export const INVOICE_MODEL: PrebuiltModel = {
  id: 'prebuilt-invoice',
  total: 'InvoiceTotal',
  date: 'InvoiceDate',
  vendor: 'VendorName',
};

/** Upload MIME types to the content types the analyze call accepts. */
const CONTENT_TYPES = {
  'application/pdf': 'application/pdf',
  'image/jpeg': 'image/jpeg',
  'image/png': 'image/png',
  'image/tiff': 'image/tiff',
  'image/bmp': 'image/bmp',
  'image/heif': 'image/heif',
  'image/heic': 'image/heif',
} as const;

type ContentType = (typeof CONTENT_TYPES)[keyof typeof CONTENT_TYPES];

function contentTypeOf(mimeType: string): ContentType | undefined {
  return (CONTENT_TYPES as Partial<Record<string, ContentType>>)[mimeType];
}

export class AzureDocumentIntelligenceProvider extends ReceiptScanProvider {
  public readonly name = 'azure';

  private client: DocumentIntelligenceClient | undefined;

  public supports(mimeType: string): boolean {
    return contentTypeOf(mimeType) !== undefined;
  }

  /**
   * Reads it as a receipt, and as an invoice when no total was found: the
   * prebuilt models can't tell the two apart, and the file type says nothing
   * (scanner apps save till receipts as PDFs too).
   */
  public async scan(
    content: Buffer,
    mimeType: string,
  ): Promise<ScannedReceipt> {
    const contentType = contentTypeOf(mimeType);
    if (!contentType) {
      return {};
    }

    const receipt = await this.analyze(RECEIPT_MODEL, content, contentType);
    if (!receipt || receipt.total !== undefined) {
      return receipt ?? {};
    }

    try {
      const invoice = await this.analyze(INVOICE_MODEL, content, contentType);
      return invoice ? mergeScans(receipt, invoice) : receipt;
    } catch (err) {
      // What the receipt model read is still worth filling in.
      logger.warn({ err }, 'Receipt scan kept the receipt fields only');
      return receipt;
    }
  }

  /** `undefined` when the document itself was refused. */
  private async analyze(
    model: PrebuiltModel,
    content: Buffer,
    contentType: ContentType,
  ): Promise<ScannedReceipt | undefined> {
    const client = this.getClient();
    const abortSignal = AbortSignal.timeout(TIMEOUT_MS);
    let initial;
    try {
      initial = await client
        .path('/documentModels/{modelId}:analyze', model.id)
        .post({
          contentType,
          body: content,
          queryParameters: { pages: PAGES },
          abortSignal,
        });
    } catch (error) {
      throw this.unavailableError(error);
    }

    if (isUnexpected(initial)) {
      // A gateway in between may answer with a page instead of JSON.
      const error = (initial.body as Partial<typeof initial.body> | undefined)
        ?.error;
      const detail = `${initial.status} ${error?.code ?? ''}: ${error?.message ?? ''}`;
      // About the document (too large for the tier, unreadable): nothing the
      // caller can do about it but type the values.
      if (
        initial.status.startsWith('4') &&
        !SERVICE_STATUSES.has(initial.status)
      ) {
        logger.warn(`Receipt could not be scanned: ${detail}`);
        return undefined;
      }

      throw this.failedError(detail);
    }

    // A failed analysis resolves too, so its error code can be read below.
    // The option is passed on to core-lro but missing from the client's type.
    const pollerOptions = {
      resolveOnUnsuccessful: true,
    } as GetLongRunningPollerOptions;
    let operation: AnalyzeOperationOutput;
    try {
      const output = await getLongRunningPoller(
        client,
        initial,
        pollerOptions,
      ).pollUntilDone({ abortSignal });
      operation = output.body as AnalyzeOperationOutput;
    } catch (error) {
      if (abortSignal.aborted) {
        throw this.unavailableError(error);
      }
      throw this.failedError(String(error));
    }

    if (operation.status !== 'succeeded') {
      const detail = `${operation.status} ${operation.error?.code ?? ''}: ${operation.error?.message ?? ''}`;
      // Accepted, then found unreadable: about the document, as above.
      if (operation.error?.code === DOCUMENT_ERROR) {
        logger.warn(`Receipt could not be scanned: ${detail}`);
        return undefined;
      }
      throw this.failedError(detail);
    }

    return scannedFrom(model, operation.analyzeResult?.documents ?? []);
  }

  private getClient(): DocumentIntelligenceClient {
    const azure = config.receiptScan.azure;
    if (!azure) {
      throw new Error('Receipt scan provider is not configured.');
    }

    this.client ??= DocumentIntelligence(azure.endpoint, { key: azure.key });

    return this.client;
  }

  private unavailableError(cause: unknown) {
    return new ApiError(
      httpStatus.SERVICE_UNAVAILABLE,
      'Receipt scan provider is temporarily unavailable.',
      { cause, code: 'RECEIPT_SCAN_PROVIDER_NETWORK_ERROR', fault: false },
    );
  }

  // The upstream detail goes into `cause` only: logged, never sent.
  private failedError(detail: string) {
    return new ApiError(
      httpStatus.BAD_GATEWAY,
      'Receipt scan provider request failed.',
      {
        cause: new Error(`${this.name} responded with ${detail}`),
        code: 'RECEIPT_SCAN_PROVIDER_ERROR',
      },
    );
  }
}

/**
 * Each field as first read with confidence. A multi-page document may come
 * back as several, e.g. the vendor on the first page and the total on the last.
 */
export function scannedFrom(
  model: PrebuiltModel,
  documents: Pick<AnalyzedDocumentOutput, 'fields'>[],
): ScannedReceipt {
  const first = (name: string): DocumentFieldOutput | undefined =>
    documents
      .map((document) => document.fields?.[name])
      .find((field) => field && (field.confidence ?? 0) >= MIN_CONFIDENCE);

  const total = first(model.total)?.valueCurrency;
  const vendor = first(model.vendor)?.valueString?.trim();

  return {
    total: total?.amount,
    currency: total?.currencyCode,
    date: first(model.date)?.valueDate,
    vendor: vendor === '' ? undefined : vendor,
  };
}

/** The first scan's fields, completed by the second's; a total keeps its currency. */
export function mergeScans(
  first: ScannedReceipt,
  second: ScannedReceipt,
): ScannedReceipt {
  const total = first.total !== undefined ? first : second;

  return {
    total: total.total,
    currency: total.currency,
    date: first.date ?? second.date,
    vendor: first.vendor ?? second.vendor,
  };
}
