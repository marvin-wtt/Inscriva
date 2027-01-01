import type { EventSetting as EventSettingModel } from '#core/database/models';
import type { EventSetting as EventSettingData } from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';

export class SettingResource extends JsonResource<
  EventSettingModel,
  EventSettingData
> {
  transform(): EventSettingData {
    return {
      id: this.data.id,
      key: this.data.key,
      data: this.data.data,
    };
  }
}
