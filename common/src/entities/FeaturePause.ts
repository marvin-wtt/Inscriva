import type { PausableFeature } from '../feature-pause/index.js';
import type { Translatable } from './Translatable.js';

/** A paused feature, as `GET /paused-features` serves it to everyone. */
export interface FeaturePause {
  feature: PausableFeature;
  /** Shown instead of the generic notice; `null` for the generic one. */
  note: Translatable | null;
}

/** The administration view of a pause: who paused it and when. */
export interface FeaturePauseDetails extends FeaturePause {
  pausedAt: string;
  pausedBy: { id: string; name: string } | null;
}

export type FeaturePauseCreateData = Pick<FeaturePause, 'note'>;
