const LANGUAGE_LOCALES: Record<string, string> = {
  de: 'de-DE',
  fr: 'fr-FR',
  pl: 'pl-PL',
  cs: 'cs-CZ',
};

/**
 * The UI locale for a browser's language. English is British unless the
 * browser asks for American, since the audience is mostly European; anything
 * unsupported gets English too.
 */
export function appLocaleFor(browserLocale: string | undefined): string {
  const locale = browserLocale?.toLowerCase() ?? '';
  const language = locale.split('-')[0] ?? '';

  if (locale === 'en-us') {
    return 'en-US';
  }

  return LANGUAGE_LOCALES[language] ?? 'en-GB';
}

/** The languages the app is translated into, each named in itself. */
export const APP_LANGUAGES = [
  { label: 'Deutsch', value: 'de-DE' },
  { label: 'Français', value: 'fr-FR' },
  { label: 'English', value: 'en-GB' },
  { label: 'Polski', value: 'pl-PL' },
  { label: 'Česky', value: 'cs-CZ' },
] as const;

// `en-US` stays active for US browsers, so English matches either variant.
export function sameLanguage(a: string, b: string): boolean {
  return a.split('-')[0]?.toLowerCase() === b.split('-')[0]?.toLowerCase();
}
