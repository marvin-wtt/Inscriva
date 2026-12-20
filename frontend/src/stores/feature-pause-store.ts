import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { FeaturePause } from '@inscriva/common/entities';
import {
  FEATURE_PAUSED,
  type PausableFeature,
} from '@inscriva/common/feature-pause';
import { api } from '@/services/api';
import { useAPIService, isAPIServiceError } from '@/services/APIService';

/**
 * Which features an administrator has paused for the whole instance, so the
 * entry points can show a notice instead of a form that would be refused.
 * The backend refuses paused requests either way; this only spares the user
 * filling in a form for nothing.
 */
export const useFeaturePauseStore = defineStore('featurePause', () => {
  const service = useAPIService();

  const pauses = ref<FeaturePause[]>([]);

  async function refresh(): Promise<void> {
    try {
      pauses.value = await service.fetchPausedFeatures();
    } catch {
      // Show the entry points: a request to a paused feature still gets a
      // clear refusal, which beats hiding everything over a failed lookup.
      pauses.value = [];
    }
  }

  function pauseOf(feature: PausableFeature): FeaturePause | undefined {
    return pauses.value.find((pause) => pause.feature === feature);
  }

  function isPaused(feature: PausableFeature): boolean {
    return pauseOf(feature) !== undefined;
  }

  // Checked once when the store is first used (stores are singletons), and
  // again whenever the server refuses a request because of a pause, so a tab
  // opened before the pause catches up.
  void refresh();
  api.interceptors.response.use(undefined, (error: unknown) => {
    if (!isAPIServiceError(error)) {
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
      return Promise.reject(error);
    }

    const body = error.response?.data as { errorCode?: unknown } | undefined;
    if (body?.errorCode === FEATURE_PAUSED) {
      void refresh();
    }

    return Promise.reject(error);
  });

  return {
    pauses,
    pauseOf,
    isPaused,
    refresh,
  };
});
