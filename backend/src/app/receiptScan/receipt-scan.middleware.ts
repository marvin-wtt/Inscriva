import { createRateLimiter } from '#core/rate-limit/rate-limit';

// Each scan spends provider quota; a stack of receipts stays well below this.
export const receiptScanLimiter = createRateLimiter('ReceiptScan', {
  limit: 30,
  perUser: true,
});
