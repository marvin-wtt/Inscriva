import type { RecoveryCodesData } from '@inscriva/common/entities';
import { api } from '@/services/api';

export function useRecoveryCodeService() {
  async function generateRecoveryCodes(): Promise<RecoveryCodesData> {
    const response = await api.post('recovery-codes');

    return response?.data?.data;
  }

  return {
    generateRecoveryCodes,
  };
}
