import type { TotpData, TotpEnableData } from '@inscriva/common/entities';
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

  return {
    setupTotp,
    enableTotp,
    disableTotp,
  };
}
