import type {
  FeaturePause,
  FeaturePauseDetails,
} from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';
import type { FeaturePauseWithUser } from './feature-pause.service.js';

/** What everyone sees: which feature is paused, and the note. */
export class FeaturePauseResource extends JsonResource<
  FeaturePauseWithUser,
  FeaturePause
> {
  transform(): FeaturePause {
    return {
      feature: this.data.feature,
      note: this.data.note,
    };
  }
}

/** The administration view, with who paused it and when. */
export class FeaturePauseDetailsResource extends JsonResource<
  FeaturePauseWithUser,
  FeaturePauseDetails
> {
  transform(): FeaturePauseDetails {
    return {
      feature: this.data.feature,
      note: this.data.note,
      pausedAt: this.data.pausedAt.toISOString(),
      pausedBy: this.data.pausedBy
        ? { id: this.data.pausedBy.id, name: this.data.pausedBy.name }
        : null,
    };
  }
}
