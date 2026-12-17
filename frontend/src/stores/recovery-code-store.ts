import { defineStore } from 'pinia';
import { ref } from 'vue';
import { useAPIService } from '@/services/APIService';
import { useFormSubmission } from '@/composables/formSubmission';
import { useProfileStore } from '@/stores/profile-store';

// Codes for any second factor; the dialogs show failures inline.
export const useRecoveryCodeStore = defineStore('recoveryCode', () => {
  const api = useAPIService();
  const profileStore = useProfileStore();
  const form = useFormSubmission();
  // Shown once, right after they are generated
  const codes = ref<string[]>();

  function generate(): Promise<void> {
    return form.submit(async () => {
      codes.value = (await api.generateRecoveryCodes()).codes;
      await profileStore.fetchProfile();
    });
  }

  function clear(): void {
    codes.value = undefined;
  }

  return {
    codes,
    error: form.error,
    isLoading: form.isLoading,
    generate,
    clear,
  };
});
