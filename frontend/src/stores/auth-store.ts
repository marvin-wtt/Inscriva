import { defineStore } from 'pinia';
import { useAPIService } from '@/services/APIService';
import type {
  Authentication,
  PasskeyCeremonyJSON,
} from '@inscriva/common/entities';
import { usePasskeyStore } from '@/stores/passkey-store';
import { isPasskeyCeremonyCancelled, startAuthentication } from '@/lib/passkey';
import { useRoute, useRouter } from 'vue-router';
import type {
  RouteLocationNormalizedGeneric,
  RouteLocationRaw,
} from 'vue-router';
import { useAuthBus } from '@/composables/bus';
import { useFormSubmission } from '@/composables/formSubmission';
import { useAction } from '@/composables/action';
import { useNotifier } from '@/composables/notifier';
import { useI18n } from 'vue-i18n';
import { useProfileStore } from '@/stores/profile-store';
import { createInitialAdmin } from '@/services/SetupService';
import { isCustomAxiosError } from '@/services/AuthService';
import { isAxiosError } from 'axios';
import { createRetryScheduler } from '@/utils/retryScheduler';
import {
  computed,
  type MaybeRefOrGetter,
  readonly,
  ref,
  toValue,
  watch,
} from 'vue';

// 'unknown' until the first session check settles, or while the server can't
// answer.
export type AuthStatus = 'unknown' | 'authenticated' | 'unauthenticated';
export type SessionOutcome =
  'authenticated' | 'unauthenticated' | 'unavailable';

type SessionResult =
  | { outcome: 'authenticated' | 'unauthenticated' }
  | { outcome: 'unavailable'; error: unknown };

export const useAuthStore = defineStore('auth', () => {
  const apiService = useAPIService();
  const router = useRouter();
  const route = useRoute();
  const bus = useAuthBus();
  const profileStore = useProfileStore();
  // Created here, in a component's setup: its first use comes after an await,
  // where useI18n() would throw and leave Pinia with an empty store
  const passkeyStore = usePasskeyStore();
  const { t } = useI18n({ useScope: 'global' });
  // The auth forms show their failures inline; other actions as toasts.
  const form = useFormSubmission();
  const { run } = useAction('auth');
  const notifier = useNotifier('auth');
  const checking = ref<boolean>(false);

  const status = ref<AuthStatus>('unknown');

  let partialAuthToken: string | undefined = undefined;

  const initRetry = createRetryScheduler();

  // Only a confirmed logout blocks navigation; while 'unknown', the layout's
  // init() decides once the session state is known.
  router.beforeEach((to) => {
    if (!to.meta.auth) {
      return;
    }
    if (status.value === 'unauthenticated') {
      return buildLoginRoute(to.fullPath);
    }
    if (needsSecondFactor(to)) {
      return buildSecureAccountRoute(to.fullPath);
    }
  });

  // The profile often arrives after the first navigation
  watch(
    () => needsSecondFactor(route),
    (needed) => {
      if (needed) {
        void router.replace(buildSecureAccountRoute(route.fullPath));
      }
    },
  );

  // An API request failed with 401: the session ended
  apiService.setOnUnauthenticated(() => {
    status.value = 'unauthenticated';
    stopRetry();

    if (route.name === 'login' || route.fullPath.startsWith('/login')) {
      return;
    }

    return redirectToLogin();
  });

  bus.on('login', () => {
    status.value = 'authenticated';
    stopRetry();
  });

  bus.on('logout', () => {
    status.value = 'unauthenticated';
    stopRetry();
  });

  async function redirectToLogin() {
    return router.push(buildLoginRoute(route.fullPath));
  }

  function buildLoginRoute(origin: string) {
    return {
      name: 'login',
      query: {
        origin: encodeURIComponent(origin),
      },
      replace: false,
    };
  }

  // Every account sets up a second factor before anything else
  function needsSecondFactor(to: RouteLocationNormalizedGeneric): boolean {
    return (
      !!to.meta.auth &&
      !to.meta.secondFactorOptional &&
      profileStore.secondFactorSetupRequired
    );
  }

  function buildSecureAccountRoute(origin: string) {
    return {
      name: 'secure-account',
      query: {
        origin: encodeURIComponent(origin),
      },
    };
  }

  // Clears form state only; the session check retry outlives the auth pages
  function reset() {
    form.reset();
  }

  function stopRetry() {
    initRetry.stop();
  }

  async function init(recheck = false) {
    if (profileStore.user && !recheck) {
      return;
    }

    const result = await tryCheckSession();
    if (result.outcome === 'unavailable') {
      initRetry.schedule(
        () => init(recheck),
        result.error,
        () => notifier.error('refresh'),
      );
    }
  }

  async function login(
    email: string,
    password: string,
    remember = false,
  ): Promise<void> {
    return form.submit(async () => {
      try {
        const result = await apiService.login(email, password, remember);

        await handleAuthentication(result, { password: true });
      } catch (error) {
        await continuePartialAuth(error, remember);
      }
    });
  }

  /**
   * @param autofill offer passkeys in the email field's autofill instead of
   *   opening the browser's prompt; waits until the user picks one
   * @param remember read once a passkey is picked, which may be much later
   */
  async function loginWithPasskey(
    remember: MaybeRefOrGetter<boolean>,
    autofill = false,
  ): Promise<void> {
    let response: PasskeyCeremonyJSON;
    try {
      const optionsJSON = await apiService.fetchPasskeyLoginOptions();
      response = {
        ...(await startAuthentication({
          optionsJSON,
          useBrowserAutofill: autofill,
        })),
      };
    } catch (error) {
      // Autofill fails quietly, a closed prompt too
      if (!autofill && !isPasskeyCeremonyCancelled(error)) {
        await form.submit(() =>
          Promise.reject(
            error instanceof Error ? error : new Error(String(error)),
          ),
        );
      }
      return;
    }

    const stay = toValue(remember);
    await form.submit(async () => {
      try {
        const result = await apiService.loginWithPasskey(response, stay);

        await handleAuthentication(result);
      } catch (error) {
        await continuePartialAuth(error, stay);
      }
    });
  }

  // Rethrows anything that isn't a further sign-in step
  async function continuePartialAuth(error: unknown, remember: boolean) {
    const response = apiService.extractPartialAuthResponse(error);
    if (!response) {
      throw error;
    }

    partialAuthToken = response.token;
    if (partialAuthToken === undefined) {
      throw error;
    }

    switch (response.partialAuthType) {
      case 'TOTP_REQUIRED':
        await router.push({
          name: 'verify-otp',
          query: {
            origin: route.query.origin,
            remember: remember ? 'true' : undefined,
          },
        });
        break;
      case 'EMAIL_NOT_VERIFIED':
        await router.push({
          name: 'verify-email',
        });
        break;
      default:
        throw error;
    }
  }

  async function verifyOtp(otp: string) {
    const token = partialAuthToken;
    if (token === undefined) {
      await router.push({
        name: 'login',
        query: route.query,
      });
      return;
    }

    const remember = route.query.remember === 'true';

    await form.submit(async () => {
      if (!otp) {
        throw new Error(t('service.invalidParams'));
      }
      try {
        const result = await apiService.verifyOtp(token, otp, remember);

        await handleAuthentication(result, { password: true });
      } catch (error) {
        // An unverified address is the next step, as after the password
        await continuePartialAuth(error, remember);
      }
    });
  }

  async function handleAuthentication(
    auth: Authentication,
    { password = false }: { password?: boolean } = {},
  ) {
    bus.emit('login', auth.profile);

    await continueToOrigin();

    if (password) {
      // The browser may save a passkey for next time without asking
      void passkeyStore.registerAutomatically();
    }
  }

  // The route passed to the login page, or the home route
  async function continueToOrigin() {
    const destination =
      typeof route.query.origin === 'string'
        ? decodeURIComponent(route.query.origin)
        : { name: 'management.events' };

    await router.push(destination);
  }

  async function checkSession(): Promise<SessionOutcome> {
    return (await tryCheckSession()).outcome;
  }

  // Only a 401 proves the session is gone; a 429, 5xx or network error
  // leaves the status untouched.
  async function tryCheckSession(): Promise<SessionResult> {
    checking.value = true;

    try {
      const profile = await apiService.fetchSession();
      bus.emit('login', profile);

      return { outcome: 'authenticated' };
    } catch (error) {
      if (!isAxiosError(error) || error.response?.status !== 401) {
        return { outcome: 'unavailable', error };
      }

      status.value = 'unauthenticated';
      stopRetry();
      if (route.meta.auth) {
        await redirectToLogin();
      }

      return { outcome: 'unauthenticated' };
    } finally {
      checking.value = false;
    }
  }

  // A failed request rejects and leaves the session (cookie, status) as-is — nothing navigates away as if it had logged out.
  async function logout(destination: RouteLocationRaw = '/'): Promise<void> {
    await run('logout', () => apiService.logout());
    bus.emit('logout');
    await router.push(destination);
  }

  async function register(name: string, email: string, password: string) {
    await form.submit(async () => {
      await apiService.register(name, email, password);

      await router.push({ name: 'login' });
    });
  }

  async function setup(
    token: string,
    name: string,
    email: string,
    password: string,
  ): Promise<'ok' | 'closed'> {
    let outcome: 'ok' | 'closed' = 'ok';

    await form.submit(async () => {
      // The web client is CSRF-protected, and init() (which normally seeds the
      // token) does not run on the setup screen — fetch one explicitly.
      await apiService.requestCsrfToken();

      try {
        const result = await createInitialAdmin(token, name, email, password);

        await handleAuthentication(result);
      } catch (e) {
        // Instance already has an admin: setup is closed. Report it to the
        // caller (the setup page handles the redirect) without surfacing an
        // error message.
        if (isCustomAxiosError(e) && e.response?.status === 403) {
          outcome = 'closed';
          return;
        }
        throw e;
      }
    });

    return outcome;
  }

  // The page confirms the request itself, so this neither toasts nor navigates
  async function forgotPassword(email: string) {
    await run('forgot-password', () => apiService.forgotPassword(email));
  }

  async function resetPassword(password: string) {
    const email = route.query.email as string | undefined;
    const token = route.query.token as string | undefined;

    await run('reset-password', async () => {
      if (!email || !token) {
        throw new Error(t('service.invalidParams'));
      }
      await apiService.resetPassword(token, email, password);
    });
    await router.push({ name: 'login' });
  }

  async function verifyEmail(token: string) {
    await run('verify-email', () => apiService.verifyEmail(token), {
      feedback: 'result',
    });
  }

  async function sendVerifyEmail() {
    const token = partialAuthToken;
    if (token === undefined) {
      await router.push({
        name: 'login',
        query: route.query,
      });
      return;
    }

    await form.submit(() => apiService.sendEmailVerify(token));
  }

  const isLoading = computed<boolean>(
    () => form.isLoading.value || checking.value,
  );

  return {
    error: form.error,
    isLoading,
    status: readonly(status),
    init,
    reset,
    checkSession,
    login,
    loginWithPasskey,
    continueToOrigin,
    logout,
    register,
    setup,
    forgotPassword,
    resetPassword,
    verifyEmail,
    sendVerifyEmail,
    verifyOtp,
  };
});
