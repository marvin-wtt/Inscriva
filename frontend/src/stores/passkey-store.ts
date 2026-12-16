import { defineStore } from 'pinia';
import { useAPIService } from '@/services/APIService';
import { useCollection } from '@/composables/resource';
import { removeById, replaceById, upsertById } from '@/utils/collection';
import { useProfileStore } from '@/stores/profile-store';
import { markReported } from '@/utils/reportedError';
import { currentDeviceName } from '@/utils/userAgent';
import {
  isPasskeyCeremonyCancelled,
  passkeyAutoRegisterSupported,
  startRegistration,
} from '@/lib/passkey';
import type { Passkey } from '@inscriva/common/entities';

const FALLBACK_NAME = 'Passkey';

export const usePasskeyStore = defineStore('passkey', () => {
  const api = useAPIService();
  const profileStore = useProfileStore();
  const passkeys = useCollection<Passkey>({
    name: 'passkey',
    fetch: () => api.fetchPasskeys(),
  });

  function fetchData() {
    return passkeys.load();
  }

  // Asks to confirm it's the user first when needed (the API interceptor)
  async function addPasskey(): Promise<void> {
    await passkeys.mutate(
      'create',
      async () => {
        const optionsJSON = await api.fetchPasskeyRegistrationOptions();
        const response = await startRegistration({ optionsJSON }).catch(
          (error: unknown) => {
            throw isPasskeyCeremonyCancelled(error)
              ? markReported(error)
              : error;
          },
        );

        return api.registerPasskey({
          response: { ...response },
          name: currentDeviceName(FALLBACK_NAME),
        });
      },
      { apply: upsertById },
    );
    // Awaited: callers read the new factor and recovery code count
    await profileStore.fetchProfile();
  }

  async function renamePasskey(passkeyId: string, name: string) {
    await passkeys.mutate(
      'update',
      () => api.updatePasskey(passkeyId, { name }),
      { apply: replaceById },
    );
  }

  async function deletePasskey(passkeyId: string): Promise<void> {
    await passkeys.mutate('delete', () => api.deletePasskey(passkeyId), {
      apply: (list) => removeById(list, passkeyId),
    });
    void profileStore.fetchProfile();
  }

  /**
   * Right after a password sign-in, browsers that support it save a passkey
   * without asking. Silent when unsupported, refused or already there.
   */
  async function registerAutomatically(): Promise<void> {
    if (!(await passkeyAutoRegisterSupported())) {
      return;
    }

    try {
      const optionsJSON = await api.fetchPasskeyRegistrationOptions(true);
      const response = await startRegistration({
        optionsJSON,
        useAutoRegister: true,
      });
      await api.registerPasskey({
        response: { ...response },
        name: currentDeviceName(FALLBACK_NAME),
        automatic: true,
      });
      void profileStore.fetchProfile();
    } catch {
      // Nothing for the user to do: the setting offers it again
    }
  }

  return {
    data: passkeys.data,
    isLoading: passkeys.isLoading,
    error: passkeys.error,
    fetchData,
    addPasskey,
    renamePasskey,
    deletePasskey,
    registerAutomatically,
  };
});
