import {
  computed,
  type ComputedRef,
  type MaybeRefOrGetter,
  toValue,
} from 'vue';
import { useI18n } from 'vue-i18n';
import type { EventDetails } from '@inscriva/common/entities';
import {
  createHealthAnswerReader,
  type HealthAnswer,
} from '@/components/event/dashboard/healthAnswers';
import { useRegistrationsStore } from '@/stores/registration-store';
import { useRegistrationHelper } from '@/composables/registrationHelper';
import { useObjectTranslation } from '@/composables/objectTranslation';

export interface HealthPerson {
  id: string;
  /** Null for a registration without a name. */
  name: string | null;
  group: string | null;
  room: string | null;
  answers: HealthAnswer[];
}

/**
 * Accepted people with health, allergy or diet answers, read from the
 * registrations on every change and never stored: what a deletion removes
 * from them is gone here too.
 */
export function useHealthSummary(
  event: MaybeRefOrGetter<Pick<EventDetails, 'form'> | undefined>,
): ComputedRef<HealthPerson[]> {
  const { locale } = useI18n({ useScope: 'global' });
  const registrationStore = useRegistrationsStore();
  const { fullName } = useRegistrationHelper();
  const { to } = useObjectTranslation();

  const reader = computed(() =>
    createHealthAnswerReader(toValue(event)?.form, locale.value),
  );

  return computed<HealthPerson[]>(() => {
    const read = reader.value;
    if (!read) {
      return [];
    }

    return (registrationStore.data ?? [])
      .filter((registration) => registration.status === 'ACCEPTED')
      .map((registration) => ({
        id: registration.id,
        name: fullName(registration) ?? null,
        group: registration.group,
        room: registration.room ? to(registration.room) : null,
        answers: read(registration.data),
      }))
      .filter((person) => person.answers.length > 0)
      .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', locale.value));
  });
}
