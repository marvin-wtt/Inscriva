import type { Translatable } from '@inscriva/common/entities';

const MAX_LENGTH = 40;

// Letters that don't decompose into a base letter and an accent.
const LETTERS: Record<string, string> = {
  ß: 'ss',
  ł: 'l',
  ø: 'o',
  đ: 'd',
  æ: 'ae',
  œ: 'oe',
};

/** A label as `^[a-z][a-z0-9_]*$`: what expressions and emails can write. */
function slug(label: Translatable, fallback: string): string {
  const text =
    [label.en, label.default, ...Object.values(label)].find(Boolean) ?? '';
  const key = text
    .toLowerCase()
    .replace(/[ßłøđæœ]/g, (letter) => LETTERS[letter] ?? letter)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^[_0-9]+/, '')
    .slice(0, MAX_LENGTH)
    .replace(/_+$/, '');

  return key || fallback;
}

/** A key from the label that isn't taken: `arrived`, then `arrived_2`. */
export function uniqueKey(
  label: Translatable,
  taken: Iterable<string>,
  fallback: string,
): string {
  // Case-insensitive: taken-over keys were typed by hand.
  const used = new Set([...taken].map((key) => key.toLowerCase()));
  const base = slug(label, fallback);

  let key = base;
  for (let i = 2; used.has(key); i++) {
    key = `${base}_${i.toString()}`;
  }

  return key;
}
