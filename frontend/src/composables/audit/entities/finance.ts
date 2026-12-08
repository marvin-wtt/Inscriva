import { useI18n } from 'vue-i18n';
import { storeToRefs } from 'pinia';
import { formatMoney } from '@inscriva/common/utils';
import type { AuditValue } from '@inscriva/common/entities';
import type { AuditEntityView } from '@/composables/audit/auditEntityView';
import { useEventDetailsStore } from '@/stores/event-details-store';

const AMOUNT_KEYS = new Set(['amount', 'originalAmount', 'openingBalance']);

// Amounts are logged in minor units of the event's currency; the record's
// number is shown as on paper, e.g. "#35" or "№ 6".
function useFinanceValue(numberKey: string, numberPrefix: string) {
  const { locale } = useI18n({ useScope: 'global' });
  const { data: event } = storeToRefs(useEventDetailsStore());

  return (key: string, value: AuditValue): string | undefined => {
    if (typeof value !== 'number') {
      return undefined;
    }
    if (key === numberKey) {
      return `${numberPrefix}${value.toString()}`;
    }
    return AMOUNT_KEYS.has(key)
      ? formatMoney(value, event.value?.currency ?? 'EUR', locale.value)
      : undefined;
  };
}

// The number identifies the record, also once deleted. It is part of the
// entry's context, which the subject line already lists — so the subject
// only steps aside for it, instead of repeating it.
function useNumberedFinanceView(
  icon: string,
  numberKey: string,
  numberPrefix: string,
): AuditEntityView {
  return {
    icon,
    subject(entry) {
      const number = entry.details?.context?.[numberKey];
      return typeof number === 'number' ? null : undefined;
    },
    formatValue: useFinanceValue(numberKey, numberPrefix),
  };
}

export function useExpenseAuditView(): AuditEntityView {
  return useNumberedFinanceView('receipt_long', 'receiptNumber', '#');
}

export function useFinanceCategoryAuditView(): AuditEntityView {
  return { icon: 'category' };
}

export function usePayoutAuditView(): AuditEntityView {
  return useNumberedFinanceView('payments', 'number', '№ ');
}

export function useIncomeAuditView(): AuditEntityView {
  return useNumberedFinanceView('savings', 'number', '№ ');
}

export function useFinanceFundAuditView(): AuditEntityView {
  return {
    icon: 'account_balance',
    formatValue: useFinanceValue('', ''),
  };
}

export function useFundTransferAuditView(): AuditEntityView {
  return useNumberedFinanceView('swap_horiz', 'number', '№ ');
}
