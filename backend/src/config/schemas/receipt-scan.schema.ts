import { z } from 'zod';

export const ReceiptScanEnvSchema = z
  .object({
    RECEIPT_SCAN_DRIVER: z
      .enum(['azure'])
      .readonly()
      .optional()
      .describe(
        'The provider that reads amount, date and vendor off a receipt ' +
          'photo when an expense is captured. Unset (default) hides receipt ' +
          'scanning in the UI.',
      ),
    AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT: z
      .url()
      .optional()
      .describe(
        'Azure Document Intelligence resource endpoint ' +
          '(e.g. "https://<name>.cognitiveservices.azure.com")',
      ),
    AZURE_DOCUMENT_INTELLIGENCE_KEY: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe('Azure Document Intelligence resource key'),
  })
  .superRefine((data, ctx) => {
    if (data.RECEIPT_SCAN_DRIVER !== 'azure') {
      return;
    }

    for (const key of [
      'AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT',
      'AZURE_DOCUMENT_INTELLIGENCE_KEY',
    ] as const) {
      if (!data[key]) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: 'Required when RECEIPT_SCAN_DRIVER is "azure".',
        });
      }
    }
  });
