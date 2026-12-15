import { api, withCaptcha, ensureCsrfToken } from '@/services/api';
import {
  type AuthConfirmData,
  type Authentication,
  type Profile,
  RECENT_AUTH_REQUIRED,
  SECOND_FACTOR_REQUIRED,
} from '@inscriva/common/entities';
import csrfTokenRetry from '@/services/csrfTokenRetry';
import { type AxiosError, type AxiosRequestConfig, isAxiosError } from 'axios';
import { Dialog } from 'quasar';
import { markReported } from '@/utils/reportedError';

export type CustomRequestConfig = AxiosRequestConfig & {
  _skipRetry?: boolean;
  _skipAuthenticationHandler?: boolean | undefined;
  _csrfRetry?: boolean | undefined;
  _recentAuthRetry?: boolean | undefined;
};

export type CustomAxiosError = AxiosError & {
  config: CustomRequestConfig;
};

let retryInterceptorsInstalled = false;
let onUnauthenticated: (() => unknown) | undefined = undefined;

function isCsrfError(error: AxiosError): boolean {
  if (error.response?.status !== 403) {
    return false;
  }

  const data = error.response.data as { errorCode?: unknown } | undefined;

  return data?.errorCode === 'EBADCSRFTOKEN';
}

// Both are answered by confirming with the second factor
function isConfirmationError(error: AxiosError): boolean {
  const data = error.response?.data as { errorCode?: unknown } | undefined;

  return (
    data?.errorCode === RECENT_AUTH_REQUIRED ||
    data?.errorCode === SECOND_FACTOR_REQUIRED
  );
}

// One dialog for concurrent requests; resolves whether the user confirmed
let pendingConfirmation: Promise<boolean> | null = null;

function confirmIdentity(): Promise<boolean> {
  pendingConfirmation ??= import('@/components/auth/ConfirmIdentityDialog.vue')
    .then(
      ({ default: component }) =>
        new Promise<boolean>((resolve) => {
          Dialog.create({ component })
            .onOk(() => resolve(true))
            .onCancel(() => resolve(false));
        }),
    )
    .finally(() => {
      pendingConfirmation = null;
    });

  return pendingConfirmation;
}

function installRetryInterceptors(requestCsrfToken: () => Promise<void>) {
  if (retryInterceptorsInstalled) {
    return;
  }

  // Retry failed requests after fetching a new CSRF token
  csrfTokenRetry(api, {
    handleTokenRefresh: requestCsrfToken,
    shouldIntercept: isCsrfError,
  });

  // A 401 means the session ended: there is nothing to refresh. Invoke the
  // registered unauthenticated handler. Installed once here
  // (not per `useAuthService()` call) so the interceptor doesn't accumulate on
  // the shared `api` instance every time a component resolves the service.
  // Interceptors are reversed for some reason. https://github.com/axios/axios/issues/1663
  api.interceptors.response.use(undefined, async (error) => {
    if (!isCustomAxiosError(error)) {
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
      return Promise.reject(error);
    }

    if (error.response?.status !== 401) {
      return Promise.reject(error);
    }

    if (error.config._skipAuthenticationHandler) {
      return Promise.reject(error);
    }

    if (onUnauthenticated) {
      await onUnauthenticated();
    }

    return Promise.reject(error);
  });

  // A sensitive action after a while: confirm it's the user, then send it
  // again. Cancelling rejects quietly, as nothing went wrong.
  api.interceptors.response.use(undefined, async (error) => {
    if (
      !isCustomAxiosError(error) ||
      !isConfirmationError(error) ||
      error.config._recentAuthRetry
    ) {
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
      return Promise.reject(error);
    }

    if (!(await confirmIdentity())) {
      return Promise.reject(markReported(error));
    }

    const retry: CustomRequestConfig = {
      ...error.config,
      _recentAuthRetry: true,
    };
    return api.request(retry);
  });

  retryInterceptorsInstalled = true;
}

export const extendAxiosConfig = (
  config: CustomRequestConfig,
): CustomRequestConfig => {
  return config;
};

export const isCustomAxiosError = (
  error: unknown,
): error is CustomAxiosError => {
  return isAxiosError(error);
};

export function useAuthService() {
  installRetryInterceptors(requestCsrfToken);

  async function login(
    email: string,
    password: string,
    remember = false,
  ): Promise<Authentication> {
    const response = await api.post('auth/login', {
      email,
      password,
      remember,
    });

    return response?.data;
  }

  async function confirmAuthentication(data: AuthConfirmData): Promise<void> {
    await api.post('auth/confirm', data);
  }

  async function logout(): Promise<void> {
    const response = await api.post('auth/logout');

    return response?.data;
  }

  // The profile doubles as the session check. A 401 here is the answer, not
  // a reason to redirect, so the unauthenticated handler stays out of it.
  async function fetchSession(): Promise<Profile> {
    const response = await api.get('profile', {
      _skipAuthenticationHandler: true,
    } as CustomRequestConfig);

    return response?.data?.data;
  }

  async function register(
    name: string,
    email: string,
    password: string,
  ): Promise<void> {
    const response = await api.post(
      'auth/register',
      { name, email, password },
      withCaptcha('signup'),
    );

    return response?.data;
  }

  async function forgotPassword(email: string): Promise<void> {
    const response = await api.post(
      'auth/forgot-password',
      { email },
      withCaptcha('forgot-password'),
    );

    return response?.data;
  }

  async function resetPassword(
    token: string,
    email: string,
    password: string,
  ): Promise<void> {
    const response = await api.post('auth/reset-password', {
      token,
      email,
      password,
    });

    return response?.data;
  }

  async function verifyEmail(token: string): Promise<void> {
    await api.post('auth/verify-email', {
      token,
    });
  }

  async function confirmEmailChange(token: string): Promise<void> {
    await api.post('auth/email-change/confirm', { token });
  }

  async function revertEmailChange(token: string): Promise<void> {
    await api.post('auth/email-change/revert', { token });
  }

  async function sendEmailVerify(token: string): Promise<void> {
    await api.post('auth/send-verification-email', {
      token,
    });
  }

  async function verifyOtp(
    token: string,
    otp: string,
    remember?: boolean,
  ): Promise<Authentication> {
    const response = await api.post('auth/verify-otp', {
      token,
      otp,
      remember,
    });

    return response?.data;
  }

  async function requestCsrfToken(): Promise<void> {
    // Delegates to the shared bootstrap in services/api so the session cookie
    // and CSRF token are established exactly once and stay in sync across callers.
    await ensureCsrfToken();
  }

  function setOnUnauthenticated(handler: () => unknown) {
    onUnauthenticated = handler;
  }

  interface PartialAuthResponse {
    token: string;
    partialAuthType: string;
  }

  interface PartialAuthError {
    response: {
      status: 403;
      data: PartialAuthResponse;
    };
  }

  function extractPartialAuthResponse(
    error: unknown,
  ): PartialAuthResponse | undefined {
    return isPartialAuthResponse(error) ? error.response.data : undefined;
  }

  function isPartialAuthResponse(error: unknown): error is PartialAuthError {
    return (
      isCustomAxiosError(error) &&
      // Forbidden
      error.response?.status === 403 &&
      // Data
      error.response?.data != null &&
      typeof error.response?.data === 'object' &&
      // Status
      'status' in error.response.data &&
      error.response.data.status === 'PARTIAL_AUTH' &&
      // Partial auth type
      'partialAuthType' in error.response.data &&
      typeof error.response.data.partialAuthType === 'string' &&
      // Token
      'token' in error.response.data &&
      typeof error.response.data.token === 'string'
    );
  }

  return {
    login,
    logout,
    confirmAuthentication,
    verifyOtp,
    register,
    forgotPassword,
    resetPassword,
    verifyEmail,
    confirmEmailChange,
    revertEmailChange,
    sendEmailVerify,
    fetchSession,
    setOnUnauthenticated,
    requestCsrfToken,
    extractPartialAuthResponse,
  };
}
