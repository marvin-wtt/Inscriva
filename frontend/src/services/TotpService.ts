import type {
  TotpData,
  TotpEnableData,
  TotpRecoveryCodesData,
} from '@inscriva/common/entities';
import { api } from '@/services/api';

export function useTotpService() {
  async function setupTotp(): Promise<TotpData> {
    const response = await api.post('totp/setup');

    return response?.data?.data;
  }

  async function enableTotp(data: TotpEnableData): Promise<void> {
    const response = await api.post('totp/enable', data);

    return response?.data;
  }

  async function disableTotp(): Promise<void> {
    await api.post('totp/disable');
  }

  async function generateTotpRecoveryCodes(): Promise<TotpRecoveryCodesData> {
    const response = await api.post('totp/recovery-codes');

    return response?.data?.data;
  }

  return {
    setupTotp,
    enableTotp,
    disableTotp,
    generateTotpRecoveryCodes,
  };
}
