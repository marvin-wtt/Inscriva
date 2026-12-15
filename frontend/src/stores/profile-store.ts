import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { useAPIService } from '@/services/APIService';
import type {
  AdminAccessGrant,
  AdminAccessGrantCreateData,
  Profile,
  ProfileUpdateData,
} from '@inscriva/common/entities';
import type { PermissionScope } from '@inscriva/common/permissions';
import { useRouter } from 'vue-router';
import { useAuthBus } from '@/composables/bus';
import { useResource } from '@/composables/resource';

export const useProfileStore = defineStore('profile', () => {
  const api = useAPIService();
  const router = useRouter();
  const authBus = useAuthBus();
  const profile = useResource<Profile>({
    name: 'profile',
    fetch: () => api.fetchProfile(),
  });

  authBus.on('login', (user) => {
    profile.seed(user);
  });

  // Refreshes the profile in place: it gates every permission check, so it
  // must never be blank while a newer copy is on its way.
  async function fetchProfile(): Promise<void> {
    if (profile.data.value === undefined) {
      await profile.load();
    } else {
      await profile.reload();
    }
  }

  function updateProfile(update: ProfileUpdateData): Promise<Profile> {
    return profile.mutate('update', () => api.updateProfile(update), {
      feedback: 'progress',
      apply: (_, updated) => updated,
    });
  }

  // An authenticator app or a passkey
  const hasSecondFactor = computed<boolean>(
    () =>
      !!profile.data.value &&
      (profile.data.value.twoFactorEnabled ||
        profile.data.value.passkeyCount > 0),
  );

  // Mirrors the backend: the role grants nothing without a second factor.
  const administrator = computed<boolean>(
    () => profile.data.value?.role === 'ADMIN' && hasSecondFactor.value,
  );

  const administratorNeedsTwoFactor = computed<boolean>(
    () => profile.data.value?.role === 'ADMIN' && !hasSecondFactor.value,
  );

  // Grants and the grace period run out without a server round trip;
  // re-check twice a minute.
  const now = ref(Date.now());
  setInterval(() => (now.value = Date.now()), 30_000);

  // Until when the user's roles work without a second factor
  const secondFactorDeadline = computed<Date | null>(() => {
    const deadline = profile.data.value?.secondFactorDeadline;
    return deadline && !hasSecondFactor.value ? new Date(deadline) : null;
  });

  const secondFactorOverdue = computed<boolean>(
    () =>
      secondFactorDeadline.value !== null &&
      secondFactorDeadline.value.getTime() <= now.value,
  );

  const adminAccess = computed<AdminAccessGrant[]>(() =>
    administrator.value
      ? (profile.data.value?.adminAccess ?? []).filter(
          (grant) =>
            grant.endedAt === null &&
            new Date(grant.expiresAt).getTime() > now.value,
        )
      : [],
  );

  function activeAdminAccess(
    scope: PermissionScope,
    scopeId: string | undefined,
  ): AdminAccessGrant | undefined {
    return adminAccess.value.find(
      (grant) => grant.scope === scope && grant.scopeId === scopeId,
    );
  }

  async function requestAdminAccess(
    data: AdminAccessGrantCreateData,
  ): Promise<void> {
    await api.requestAdminAccess(data);
    await fetchProfile();
  }

  async function endAdminAccess(grantId: string): Promise<void> {
    await api.endAdminAccess(grantId);
    await fetchProfile();
  }

  async function deleteProfile(): Promise<void> {
    await profile.mutate('delete', () => api.deleteProfile(), {
      feedback: 'progress',
    });
    profile.reset();
    authBus.emit('logout');
    await router.push('/');
  }

  return {
    user: profile.data,
    administrator,
    administratorNeedsTwoFactor,
    hasSecondFactor,
    secondFactorDeadline,
    secondFactorOverdue,
    adminAccess,
    activeAdminAccess,
    requestAdminAccess,
    endAdminAccess,
    error: profile.error,
    isLoading: profile.isLoading,
    reset: profile.reset,
    fetchProfile,
    updateProfile,
    deleteProfile,
  };
});
