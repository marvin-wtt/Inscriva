import { defineStore } from 'pinia';
import { computed, watch } from 'vue';
import { useAPIService } from '@/services/APIService';
import {
  useCollection,
  useResource,
  useRouteKey,
} from '@/composables/resource';
import { removeById, replaceById, upsertById } from '@/utils/collection';
import { useFinanceStore } from '@/stores/finance-store';
import type {
  FinanceFeeFunds,
  FinanceFund,
  FinanceFundCreateData,
  FinanceFundUpdateData,
  FundTransfer,
  FundTransferCreateData,
  FundTransferUpdateData,
} from '@inscriva/common/entities';

/**
 * Where the event's money is — a cash box, an account — and the transfers
 * between them (architecture/finances.md, "Funds").
 */
export const useFundStore = defineStore('fund', () => {
  const api = useAPIService();
  const key = useRouteKey('eventId');
  const financeStore = useFinanceStore();

  const funds = useCollection<FinanceFund>({
    name: 'financeFund',
    key,
    fetch: (eventId) => api.fetchFinanceFunds(eventId),
    realtime: { resource: 'finance_fund' },
  });

  const feeFunds = useResource<FinanceFeeFunds>({
    name: 'financeFund',
    key,
    fetch: (eventId) => api.fetchFeeFunds(eventId),
  });

  const transfers = useCollection<FundTransfer>({
    name: 'fundTransfer',
    key,
    fetch: (eventId) => api.fetchFundTransfers(eventId),
    realtime: {
      resource: 'fund_transfer',
      fetchOne: (eventId, id) => api.fetchFundTransfer(eventId, id),
    },
  });

  const activeFunds = computed(() =>
    (funds.data.value ?? []).filter((fund) => fund.archivedAt === null),
  );
  const fundsById = computed(
    () => new Map((funds.data.value ?? []).map((fund) => [fund.id, fund])),
  );
  /** With one fund there is nothing to choose, so pickers stay hidden. */
  const hasChoice = computed(() => activeFunds.value.length > 1);

  /** Between two accounts the bank moves it; with a cash box it is cash. */
  function isBankTransfer(fromFundId: string | null, toFundId: string | null) {
    const kind = (id: string | null) =>
      id ? fundsById.value.get(id)?.kind : undefined;
    return kind(fromFundId) === 'ACCOUNT' && kind(toFundId) === 'ACCOUNT';
  }

  /** Records the day an ordered bank transfer went through. */
  function markTransferred(transfer: FundTransfer, transferredOn: string) {
    return updateTransfer(transfer.id, { transferredOn });
  }

  // Fund balances live in the summary; the fee defaults and the pickers
  // follow the fund list.
  watch(funds.data, (_next, prev) => {
    if (prev !== undefined) {
      void feeFunds.reload();
      void financeStore.reloadFundDerived();
    }
  });
  watch(transfers.data, (_next, prev) => {
    if (prev !== undefined) {
      void financeStore.reloadFundDerived();
    }
  });

  /** Transfers only for those who see every expense, like income. */
  function fetchData({ transfers: withTransfers }: { transfers: boolean }) {
    return Promise.all([
      funds.load(),
      feeFunds.load(),
      withTransfers ? transfers.load() : undefined,
    ]);
  }

  function createFund(data: FinanceFundCreateData): Promise<FinanceFund> {
    return funds.mutate(
      'create',
      (eventId) => api.createFinanceFund(eventId, data),
      { apply: upsertById },
    );
  }

  function updateFund(
    fundId: string,
    data: FinanceFundUpdateData,
  ): Promise<FinanceFund> {
    return funds.mutate(
      'update',
      (eventId) => api.updateFinanceFund(eventId, fundId, data),
      // Archiving can hand fee defaults to another fund.
      { apply: replaceById, multiWrite: true },
    );
  }

  function orderFunds(ids: string[]): Promise<FinanceFund[]> {
    return funds.mutate(
      'order',
      (eventId) => api.orderFinanceFunds(eventId, ids),
      {
        optimistic: (list) =>
          list.map((fund) => {
            const position = ids.indexOf(fund.id);
            return position === -1 ? fund : { ...fund, position };
          }),
        apply: (_list, result) => result,
      },
    );
  }

  async function deleteFund(fundId: string): Promise<void> {
    await funds.mutate(
      'delete',
      (eventId) => api.deleteFinanceFund(eventId, fundId),
      { apply: (list) => removeById(list, fundId) },
    );
  }

  function updateFeeFunds(data: FinanceFeeFunds): Promise<FinanceFeeFunds> {
    return feeFunds.mutate(
      'feeFunds',
      (eventId) => api.updateFeeFunds(eventId, data),
      { apply: (_current, result) => result },
    );
  }

  function createTransfer(data: FundTransferCreateData): Promise<FundTransfer> {
    return transfers.mutate(
      'create',
      (eventId) => api.createFundTransfer(eventId, data),
      { apply: upsertById, feedback: 'result' },
    );
  }

  /** A rare extra: an ATM receipt or the signed slip, kept with it. */
  function attachTransferDocument(
    transfer: FundTransfer,
    file: File,
  ): Promise<FundTransfer> {
    return transfers.mutate(
      'attach',
      async (eventId) => {
        const uploaded = await api.createTemporaryFile({ file });
        const current =
          transfers.data.value?.find((t) => t.id === transfer.id) ?? transfer;
        return api.updateFundTransfer(eventId, transfer.id, {
          fileIds: [...current.files.map((f) => f.id), uploaded.id],
        });
      },
      { apply: replaceById, feedback: 'result' },
    );
  }

  function updateTransfer(
    transferId: string,
    data: FundTransferUpdateData,
  ): Promise<FundTransfer> {
    return transfers.mutate(
      'update',
      (eventId) => api.updateFundTransfer(eventId, transferId, data),
      { apply: replaceById },
    );
  }

  async function deleteTransfer(transferId: string): Promise<void> {
    await transfers.mutate(
      'delete',
      (eventId) => api.deleteFundTransfer(eventId, transferId),
      { apply: (list) => removeById(list, transferId), feedback: 'result' },
    );
  }

  return {
    funds: funds.data,
    activeFunds,
    fundsById,
    hasChoice,
    isBankTransfer,
    markTransferred,
    attachTransferDocument,
    feeFunds: feeFunds.data,
    transfers: transfers.data,
    isLoading: computed(
      () => funds.isLoading.value || transfers.isLoading.value,
    ),
    fetchData,
    createFund,
    updateFund,
    orderFunds,
    deleteFund,
    updateFeeFunds,
    createTransfer,
    updateTransfer,
    deleteTransfer,
  };
});
