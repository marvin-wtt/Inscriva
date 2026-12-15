import { useI18n } from 'vue-i18n';
import type { Translatable } from '@inscriva/common/entities';
import { translate } from '@inscriva/common/utils';

export function useObjectTranslation() {
  const { locale, fallbackLocale } = useI18n({
    useScope: 'global',
  });

  // A bare string is untranslated text, as SurveyJS stores it until translated.
  function to(value: Translatable | string | undefined | null): string {
    const fallback =
      typeof fallbackLocale.value === 'string' ? fallbackLocale.value : 'en';

    return translate(value, locale.value, fallback) ?? '';
  }

  /** Every distinct text, for where no single locale applies. */
  function toAll(value: Translatable | string | undefined | null): string {
    if (value == null) {
      return '';
    }
    if (typeof value === 'string') {
      return value;
    }

    return [...new Set(Object.values(value).filter(Boolean))].join(' / ');
  }

  return {
    to,
    toAll,
  };
}
