import { useI18n } from 'vue-i18n';
import type { InternalField } from '@inscriva/common/entities';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { parseLocalDate } from '@/utils/date';
import { internalValueText } from '@/utils/internalFieldValue';

/** An internal field's value as it is shown on screen. */
export function useInternalValueText() {
  const { t, d } = useI18n({ useScope: 'global' });
  const { to } = useObjectTranslation();

  return (field: InternalField, value: unknown): string =>
    internalValueText(field, value, {
      translate: to,
      yesLabel: t('internalFields.yes'),
      date: (date) => d(parseLocalDate(date), { dateStyle: 'medium' }),
    });
}
