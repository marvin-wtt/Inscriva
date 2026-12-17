import type { RecoveryCodesData } from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';

export class RecoveryCodesResource extends JsonResource<
  string[],
  RecoveryCodesData
> {
  transform(): RecoveryCodesData {
    return { codes: this.data };
  }
}
