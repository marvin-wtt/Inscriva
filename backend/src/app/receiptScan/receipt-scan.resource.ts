import type {
  ReceiptScanResult,
  ReceiptScanStatus,
} from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';

export class ReceiptScanStatusResource extends JsonResource<
  ReceiptScanStatus,
  ReceiptScanStatus
> {
  transform(): ReceiptScanStatus {
    return { available: this.data.available };
  }
}

export class ReceiptScanResultResource extends JsonResource<
  ReceiptScanResult,
  ReceiptScanResult
> {
  transform(): ReceiptScanResult {
    return {
      amount: this.data.amount,
      currency: this.data.currency,
      date: this.data.date,
      vendor: this.data.vendor,
    };
  }
}
