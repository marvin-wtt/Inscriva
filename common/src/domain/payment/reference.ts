/**
 * Transfer references (`K7MX-0042`): the event's code and the registration's
 * number. Digits and upper-case letters without 0/O and 1/I, which are
 * misread on a bank statement.
 */
export const REFERENCE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const REFERENCE_CODE_LENGTH = 4;

export function formatPaymentReference(code: string, number: number): string {
  return `${code}-${String(number).padStart(4, '0')}`;
}

/**
 * Reads a reference as typed or copied from a statement: any case, with or
 * without the dash, spaces ignored, and with the text a transfer adds after it.
 * `null` when it isn't one.
 */
export function parsePaymentReference(
  input: string,
): { code: string; number: number } | null {
  const text = input.trim().toUpperCase();
  const match =
    /^([0-9A-Z]{4})[\s-]*(\d{4,})\s/.exec(text) ??
    /^([0-9A-Z]{4})-?(\d+)$/.exec(text.replace(/\s+/g, ''));
  if (!match?.[1] || !match[2]) {
    return null;
  }

  return { code: match[1], number: Number(match[2]) };
}

/** Longest text after a reference: short enough to type, and for statements. */
export const MAX_REFERENCE_TEXT = 40;

/** Letters that don't lose their accent by decomposing, or are spelled out. */
const SPELLED: Record<string, string> = {
  ä: 'ae',
  ö: 'oe',
  ü: 'ue',
  Ä: 'Ae',
  Ö: 'Oe',
  Ü: 'Ue',
  ß: 'ss',
  æ: 'ae',
  Æ: 'Ae',
  œ: 'oe',
  Œ: 'Oe',
  ø: 'o',
  Ø: 'O',
  ł: 'l',
  Ł: 'L',
  đ: 'd',
  Đ: 'D',
  '’': "'",
  '–': '-',
  '—': '-',
  '&': '+',
};

/** In the characters every SEPA bank takes, cut after a whole word. */
function bankText(text: string): string {
  const plain = text
    .normalize('NFC')
    .replace(/./gu, (char) => SPELLED[char] ?? char)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9/?:().,'+-]+/g, ' ')
    .trim();
  if (!/[A-Za-z0-9]/.test(plain)) {
    return '';
  }
  if (plain.length <= MAX_REFERENCE_TEXT) {
    return plain;
  }
  // One more character tells whether the cut falls between two words.
  const cut = plain.slice(0, MAX_REFERENCE_TEXT + 1);
  const end = cut.lastIndexOf(' ');

  return cut
    .slice(0, end > 0 ? end : MAX_REFERENCE_TEXT)
    .replace(/[^A-Za-z0-9.)]+$/, '');
}

/**
 * What a transfer quotes: the reference, then a text saying what it is for.
 * Payments are matched by the reference alone, so it always comes first.
 */
export function transferReference(
  reference: string,
  text: string | null | undefined,
): string {
  return `${reference} ${bankText(text ?? '')}`.trim();
}
