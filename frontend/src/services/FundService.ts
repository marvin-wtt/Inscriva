import type {
  FinanceFeeFunds,
  FinanceFund,
  FinanceFundCreateData,
  FinanceFundUpdateData,
  FundTransfer,
  FundTransferCreateData,
  FundTransferUpdateData,
} from '@inscriva/common/entities';
import { api } from '@/services/api';

export function useFundService() {
  async function fetchFinanceFunds(eventId: string): Promise<FinanceFund[]> {
    const response = await api.get(`events/${eventId}/finance-funds/`);

    return response?.data?.data;
  }

  async function createFinanceFund(
    eventId: string,
    data: FinanceFundCreateData,
  ): Promise<FinanceFund> {
    const response = await api.post(`events/${eventId}/finance-funds/`, data);

    return response?.data?.data;
  }

  async function updateFinanceFund(
    eventId: string,
    fundId: string,
    data: FinanceFundUpdateData,
  ): Promise<FinanceFund> {
    const response = await api.patch(
      `events/${eventId}/finance-funds/${fundId}/`,
      data,
    );

    return response?.data?.data;
  }

  async function orderFinanceFunds(
    eventId: string,
    ids: string[],
  ): Promise<FinanceFund[]> {
    const response = await api.put(`events/${eventId}/finance-funds/order/`, {
      ids,
    });

    return response?.data?.data;
  }

  async function deleteFinanceFund(
    eventId: string,
    fundId: string,
  ): Promise<void> {
    await api.delete(`events/${eventId}/finance-funds/${fundId}/`);
  }

  async function fetchFeeFunds(eventId: string): Promise<FinanceFeeFunds> {
    const response = await api.get(
      `events/${eventId}/finance-funds/fee-funds/`,
    );

    return response?.data?.data;
  }

  async function updateFeeFunds(
    eventId: string,
    feeFunds: FinanceFeeFunds,
  ): Promise<FinanceFeeFunds> {
    const response = await api.put(
      `events/${eventId}/finance-funds/fee-funds/`,
      { feeFunds },
    );

    return response?.data?.data;
  }

  async function fetchFundTransfers(eventId: string): Promise<FundTransfer[]> {
    const response = await api.get(`events/${eventId}/fund-transfers/`);

    return response?.data?.data;
  }

  async function fetchFundTransfer(
    eventId: string,
    transferId: string,
  ): Promise<FundTransfer> {
    const response = await api.get(
      `events/${eventId}/fund-transfers/${transferId}/`,
    );

    return response?.data?.data;
  }

  async function createFundTransfer(
    eventId: string,
    data: FundTransferCreateData,
  ): Promise<FundTransfer> {
    const response = await api.post(`events/${eventId}/fund-transfers/`, data);

    return response?.data?.data;
  }

  async function updateFundTransfer(
    eventId: string,
    transferId: string,
    data: FundTransferUpdateData,
  ): Promise<FundTransfer> {
    const response = await api.patch(
      `events/${eventId}/fund-transfers/${transferId}/`,
      data,
    );

    return response?.data?.data;
  }

  async function deleteFundTransfer(
    eventId: string,
    transferId: string,
  ): Promise<void> {
    await api.delete(`events/${eventId}/fund-transfers/${transferId}/`);
  }

  return {
    fetchFinanceFunds,
    createFinanceFund,
    updateFinanceFund,
    orderFinanceFunds,
    deleteFinanceFund,
    fetchFeeFunds,
    updateFeeFunds,
    fetchFundTransfers,
    fetchFundTransfer,
    createFundTransfer,
    updateFundTransfer,
    deleteFundTransfer,
  };
}
