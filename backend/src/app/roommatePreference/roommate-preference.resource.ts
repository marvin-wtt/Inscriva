import type { RoommatePreference } from '#generated/prisma/client.js';
import type { RoommatePreference as RoommatePreferenceData } from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';

export class RoommatePreferenceResource extends JsonResource<
  RoommatePreference,
  RoommatePreferenceData
> {
  transform(): RoommatePreferenceData {
    return {
      id: this.data.id,
      fromRegistrationId: this.data.fromRegistrationId,
      toRegistrationId: this.data.toRegistrationId,
      answersFingerprint: this.data.answersFingerprint,
    };
  }
}
