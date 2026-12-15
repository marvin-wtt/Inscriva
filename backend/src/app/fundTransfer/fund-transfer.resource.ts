import type { FundTransfer as FundTransferData } from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';
import { FileResource } from '#app/file/file.resource';
import type { FundTransferView } from '#app/fundTransfer/fund-transfer.service';

export class FundTransferResource extends JsonResource<
  FundTransferView,
  FundTransferData
> {
  transform(): FundTransferData {
    return {
      id: this.data.id,
      number: this.data.number,
      label: `${this.data.finance.transferNumberPrefix}${this.data.number.toString()}`,
      fromFundId: this.data.fromFundId,
      toFundId: this.data.toFundId,
      amount: this.data.amount,
      transferredOn: this.data.transferredOn,
      note: this.data.note,
      locale: this.data.locale,
      createdByUserId: this.data.createdByUserId,
      createdByName: this.data.createdBy?.name ?? null,
      files: FileResource.collection(this.data.files).transform(),
      createdAt: this.data.createdAt.toISOString(),
      updatedAt: this.data.updatedAt?.toISOString() ?? null,
    };
  }
}
