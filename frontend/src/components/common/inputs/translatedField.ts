import type { InjectionKey, Ref } from 'vue';

/**
 * Provided by TranslatedInput to the field it renders: true while that field
 * is one of several languages, so a field can quiet down its extras.
 */
export const TRANSLATED_FIELD_KEY: InjectionKey<Readonly<Ref<boolean>>> =
  Symbol('translatedField');
