import DocumentIntelligence, {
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

function confident(field: DocumentFieldOutput | undefined) {
  return field && (field.confidence ?? 0) >= MIN_CONFIDENCE ? field : undefined;
}

export class AzureDocumentIntelligenceProvider extends ReceiptScanProvider {
  public readonly name = 'azure';

  private client: DocumentIntelligenceClient | undefined;

  public supports(mimeType: string): boolean {
    return contentTypeOf(mimeType) !== undefined;
  }

  public async scan(
    content: Buffer,
    mimeType: string,
  ): Promise<ScannedReceipt> {
    const contentType = contentTypeOf(mimeType);
    if (!contentType) {
      return {};
    }

    const client = this.getClient();
    let initial;
    try {
      initial = await client
        .path('/documentModels/{modelId}:analyze', 'prebuilt-receipt')
        // Only the first page: a page is what the quota counts.
        .post({ contentType, body: content, queryParameters: { pages: '1' } });
    } catch (error) {
      throw this.unavailableError(error);
    }

    if (isUnexpected(initial)) {
      const { error } = initial.body;
      // 400s are about the document (too large for the tier, unreadable):
      // nothing the caller can do about it but type the values.
      if (initial.status === '400') {
        logger.warn(`Receipt could not be scanned: ${error.code}`);
        return {};
      }

      throw this.failedError(
        `${initial.status} ${error.code}: ${error.message}`,
      );
    }

    let operation: AnalyzeOperationOutput;
    try {
      const output = await getLongRunningPoller(
        client,
        initial,
      ).pollUntilDone();
      operation = output.body as AnalyzeOperationOutput;
    } catch (error) {
      // The poller throws for a failed analysis as well as a lost connection.
      throw this.failedError(String(error));
    }

    if (operation.status !== 'succeeded') {
      throw this.failedError(
        `${operation.status} ${operation.error?.code ?? ''}: ${operation.error?.message ?? ''}`,
      );
    }

    return receiptOf(operation.analyzeResult?.documents?.at(0)?.fields ?? {});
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

/** The prebuilt receipt model's fields, as far as they were read with confidence. */
export function receiptOf(
  fields: Record<string, DocumentFieldOutput>,
): ScannedReceipt {
  const total = confident(fields.Total)?.valueCurrency;
  const date = confident(fields.TransactionDate)?.valueDate;
  const vendor = confident(fields.MerchantName)?.valueString?.trim();

  return {
    total: total?.amount,
    currency: total?.currencyCode,
    date,
    vendor: vendor ?? undefined,
  };
}
