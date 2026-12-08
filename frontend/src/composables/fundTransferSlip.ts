import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { storeToRefs } from 'pinia';
import type { FundTransfer } from '@inscriva/common/entities';
import { parseLocalDate } from '@/utils/date';
import { formatIban, translate } from '@inscriva/common/utils';
import { useFundStore } from '@/stores/fund-store';
import { printFundTransferSlip } from '@/components/event/finances/printFundTransferSlip';
import { useFinanceFormat } from '@/composables/financeFormat';
import { useEventDetailsStore } from '@/stores/event-details-store';

/** Prints a transfer's slip in its own language. */
export function useFundTransferSlip() {
  const quasar = useQuasar();
  const { d } = useI18n({ useScope: 'global' });
  const { money, fundName } = useFinanceFormat();
  const { data: event } = storeToRefs(useEventDetailsStore());
  const fundStore = useFundStore();

  return (transfer: FundTransfer) => {
    const { locale } = transfer;
    const eventName = event.value
      ? (translate(event.value.name, locale, 'en') ?? '')
      : '';
    const account = fundStore.fundsById.get(transfer.toFundId)?.bankAccount;
    const bank = fundStore.isBankTransfer(
      transfer.fromFundId,
      transfer.toFundId,
    )
      ? {
          recipient: account
            ? { ...account, iban: formatIban(account.iban) }
            : null,
          // SEPA allows 140 characters; the event name gives way.
          reference: `${transfer.label} ${eventName}`.slice(0, 140).trimEnd(),
        }
      : null;

    printFundTransferSlip(
      {
        locale,
        label: transfer.label,
        eventName,
        createdOn: d(new Date(transfer.createdAt), 'date', locale),
        createdByName: transfer.createdByName,
        fromFund: fundName(transfer.fromFundId, locale),
        toFund: fundName(transfer.toFundId, locale),
        amount: money(transfer.amount, undefined, locale),
        transferredOn: transfer.transferredOn
          ? d(parseLocalDate(transfer.transferredOn), 'date', locale)
          : null,
        note: transfer.note,
        bank,
      },
      (message) => quasar.notify({ type: 'negative', message }),
    );
  };
}
