import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { RegistrationFee } from '@inscriva/common/entities';
import { paymentOptions } from '@inscriva/common/domain/payment';
import { currentDateInTimeZone } from '@inscriva/common/utils';
import { useFinanceFormat } from '@/composables/financeFormat';
import { usePermissions } from '@/composables/permissions';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useFeeStore } from '@/stores/fee-store';
import { parseLocalDate } from '@/utils/date';
import {
  feeRequestState,
  isOwing,
  type FeeRequestState,
} from '@/utils/registrationFee';

/** Where asking a registration to pay stands, in words, by the event's date. */
export function useFeeRequest() {
  const { t, d } = useI18n();
  const { money } = useFinanceFormat();
  const { can } = usePermissions();
  const eventStore = useEventDetailsStore();
  const feeStore = useFeeStore();

  const today = computed(() =>
    currentDateInTimeZone(eventStore.data?.timezone ?? 'UTC'),
  );

  function state(fee: RegistrationFee): FeeRequestState {
    return feeRequestState(fee, today.value);
  }

  /** Owes, but its group has no way to pay: no payment email goes out. */
  function lacksOptions(fee: RegistrationFee): boolean {
    const collection = feeStore.collection;
    if (!collection || !isOwing(fee)) {
      return false;
    }
    const { groups, settings } = collection;
    const entry =
      groups.length === 1
        ? groups[0]
        : groups.find(({ group }) => group === fee.group);

    return (
      !!entry &&
      paymentOptions(entry.bankAccount, settings.methods).length === 0
    );
  }

  /** One line for the fee's row; `null` when there is nothing to say. */
  function describe(fee: RegistrationFee): string | null {
    if (fee.status !== 'ACCEPTED') {
      return null;
    }
    const current = state(fee);
    const request = current.current;
    if (!request) {
      return null;
    }
    const due = d(parseLocalDate(request.dueOn), 'date');
    const parts: string[] = [];
    if (current.overdue) {
      parts.push(t('finance.fee.request.overdue', { due }));
    } else if (current.open > 0) {
      parts.push(
        current.deposit
          ? t('finance.fee.request.deposit', {
              amount: money(current.open, fee.balance.currency),
              due,
            })
          : t('finance.fee.request.requested', { due }),
      );
    } else if (current.unrequested) {
      parts.push(
        current.deposit
          ? t('finance.fee.request.rest')
          : t('finance.fee.request.raised'),
      );
    } else {
      return null;
    }
    if (request.reminderCount > 0 && current.open > 0) {
      parts.push(
        t('finance.fee.request.reminded', { n: request.reminderCount }),
      );
    }
    if (current.bounced) {
      parts.push(t('finance.fee.request.bounced'));
    }

    if (lacksOptions(fee)) {
      parts.push(t('finance.fee.request.noOptions'));
    }

    return parts.join(' · ');
  }

  const canRequest = computed(
    () =>
      can('event.payments.request') &&
      !eventStore.data?.registrationDataPurgedAt,
  );
  /** Nothing is mailed for an organization still to be verified. */
  const unverified = computed(
    () =>
      !!eventStore.data &&
      eventStore.data.organizationVerificationStatus !== 'VERIFIED',
  );

  return { today, state, describe, lacksOptions, canRequest, unverified };
}
