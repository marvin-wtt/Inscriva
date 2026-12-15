import type {
  Authentication,
  Passkey,
  PasskeyCeremonyJSON,
  PasskeyRegistrationVerifyData,
  PasskeyUpdateData,
} from '@inscriva/common/entities';
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import { api } from '@/services/api';
import type { CustomRequestConfig } from '@/services/AuthService';

export function usePasskeyService() {
  async function fetchPasskeys(): Promise<Passkey[]> {
    const response = await api.get('passkeys');

    return response?.data?.data;
  }

  /**
   * @param silent fail instead of asking the user to confirm it's them, for
   *   the automatic upgrade right after a sign-in
   */
  async function fetchPasskeyRegistrationOptions(
    silent = false,
  ): Promise<PublicKeyCredentialCreationOptionsJSON> {
    const config: CustomRequestConfig = { _recentAuthRetry: silent };
    const response = await api.post(
      'passkeys/registration/options',
      undefined,
      config,
    );

    return response?.data?.data;
  }

  async function registerPasskey(
    data: PasskeyRegistrationVerifyData,
  ): Promise<Passkey> {
    const response = await api.post('passkeys/registration/verify', data);

    return response?.data?.data;
  }

  async function updatePasskey(
    passkeyId: string,
    data: PasskeyUpdateData,
  ): Promise<Passkey> {
    const response = await api.patch(`passkeys/${passkeyId}`, data);

    return response?.data?.data;
  }

  async function deletePasskey(passkeyId: string): Promise<void> {
    await api.delete(`passkeys/${passkeyId}`);
  }

  async function fetchPasskeyLoginOptions(): Promise<PublicKeyCredentialRequestOptionsJSON> {
    const response = await api.post('auth/passkey/options');

    return response?.data?.data;
  }

  async function loginWithPasskey(
    response: PasskeyCeremonyJSON,
    remember: boolean,
  ): Promise<Authentication> {
    const result = await api.post('auth/passkey/verify', {
      response,
      remember,
    });

    return result?.data;
  }

  async function fetchPasskeyConfirmOptions(): Promise<PublicKeyCredentialRequestOptionsJSON> {
    const response = await api.post('auth/confirm/options');

    return response?.data?.data;
  }

  return {
    fetchPasskeys,
    fetchPasskeyRegistrationOptions,
    registerPasskey,
    updatePasskey,
    deletePasskey,
    fetchPasskeyLoginOptions,
    loginWithPasskey,
    fetchPasskeyConfirmOptions,
  };
}
