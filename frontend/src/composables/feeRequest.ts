import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { RegistrationFee } from '@inscriva/common/entities';
import { currentDateInTimeZone } from '@inscriva/common/utils';
import { useFinanceFormat } from '@/composables/financeFormat';
import { usePermissions } from '@/composables/permissions';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { parseLocalDate } from '@/utils/date';
import { feeRequestState, type FeeRequestState } from '@/utils/registrationFee';

/** Where asking a registration to pay stands, in words, by the event's date. */
export function useFeeRequest() {
  const { t, d } = useI18n();
  const { money } = useFinanceFormat();
  const { can } = usePermissions();
  const eventStore = useEventDetailsStore();

  const today = computed(() =>
    currentDateInTimeZone(eventStore.data?.timezone ?? 'UTC'),
  );

  function state(fee: RegistrationFee): FeeRequestState {
    return feeRequestState(fee, today.value);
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
      parts.push(t('finance.fee.request.rest'));
    } else {
      return null;
    }
    if (request.reminderCount > 0 && current.open > 0) {
      parts.push(
        t('finance.fee.request.reminded', { n: request.reminderCount }),
      );
    }
    if (request.bounced) {
      parts.push(t('finance.fee.request.bounced'));
    }

    return parts.join(' · ');
  }

  const canRequest = computed(() => can('event.payments.request'));

  return { today, state, describe, canRequest };
}
