import { api } from '@/services/api';
import type {
  FeaturePause,
  FeaturePauseDetails,
  Translatable,
} from '@inscriva/common/entities';
import type { PausableFeature } from '@inscriva/common/feature-pause';

export function useFeaturePauseService() {
  async function fetchPausedFeatures(): Promise<FeaturePause[]> {
    const response = await api.get('paused-features/');

    return response?.data?.data;
  }

  async function fetchFeaturePauseDetails(): Promise<FeaturePauseDetails[]> {
    const response = await api.get('admin/paused-features/');

    return response?.data?.data;
  }

  async function pauseFeature(
    feature: PausableFeature,
    note: Translatable | null,
  ): Promise<FeaturePauseDetails> {
    const response = await api.put(`admin/paused-features/${feature}`, {
      note,
    });

    return response?.data?.data;
  }

  async function resumeFeature(feature: PausableFeature): Promise<void> {
    await api.delete(`admin/paused-features/${feature}`);
  }

  return {
    fetchPausedFeatures,
    fetchFeaturePauseDetails,
    pauseFeature,
    resumeFeature,
  };
}
