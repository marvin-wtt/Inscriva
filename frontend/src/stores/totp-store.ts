import { defineStore } from 'pinia';
import { ref } from 'vue';
import { useAPIService } from '@/services/APIService';
import { useFormSubmission } from '@/composables/formSubmission';
import type { TotpData } from '@inscriva/common/entities';
import { useProfileStore } from '@/stores/profile-store';

// The two-factor dialogs show failures inline.
export const useTotpStore = defineStore('totp', () => {
  const api = useAPIService();
  const profileStore = useProfileStore();
  const form = useFormSubmission();
  const data = ref<TotpData>();
  const recoveryCodes = ref<string[]>();

  function setupTotp(): Promise<void> {
    return form.submit(async () => {
      data.value = await api.setupTotp();
    });
  }

  function enableTotp(otp: string): Promise<void> {
    return form.submit(async () => {
      await api.enableTotp({ otp });
      data.value = undefined;
      await profileStore.fetchProfile();
    });
  }

  function disableTotp(): Promise<void> {
    return form.submit(async () => {
      await api.disableTotp();
      data.value = undefined;
      recoveryCodes.value = undefined;
      await profileStore.fetchProfile();
    });
  }

  function generateRecoveryCodes(): Promise<void> {
    return form.submit(async () => {
      recoveryCodes.value = (await api.generateTotpRecoveryCodes()).codes;
    });
  }

  function clearRecoveryCodes(): void {
    recoveryCodes.value = undefined;
  }

  return {
    data,
    error: form.error,
    isLoading: form.isLoading,
    recoveryCodes,
    setupTotp,
    enableTotp,
    disableTotp,
    generateRecoveryCodes,
    clearRecoveryCodes,
  };
});
