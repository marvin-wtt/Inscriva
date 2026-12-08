import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';
import { APP_LOCALES, type AppLocale, eventTextLocales } from '@/i18n/locales';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useLanguageName } from '@/composables/addedLocales';

/** The languages a printed document can be written in. */
export function useDocumentLocales() {
  const { locale } = useI18n({ useScope: 'global' });
  const { data: event } = storeToRefs(useEventDetailsStore());
  const languageName = useLanguageName();

  // The event's own languages first: its people most likely read those.
  const options = computed(() => {
    const own = eventTextLocales(event.value?.countries);
    return [...own, ...APP_LOCALES.filter((l) => !own.includes(l))].map(
      (value) => ({ value, label: languageName(value) }),
    );
  });

  /** The reader's language, as far as documents are written in it. */
  const preferred = computed<AppLocale>(() => {
    const language = locale.value.slice(0, 2);
    return APP_LOCALES.find((l) => l === language) ?? 'en';
  });

  /** A stored `de-DE` reads as the language alone. */
  const nameOf = (locale: string) => languageName(locale.slice(0, 2));

  return { options, preferred, nameOf };
}
