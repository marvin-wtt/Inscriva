import { phoneNumberRanges } from '@/components/common/notes/phoneLinks';

export type NoteActionKind = 'call' | 'map' | 'mail' | 'link';

export interface NoteAction {
  kind: NoteActionKind;
  href: string;
  /** The domain of a plain link; the other kinds are labelled by their kind. */
  host?: string;
}

const MARKDOWN_LINK = /\[([^\]]*)]\(([^)\s]+)\)/g;
const BARE_URL = /\b(?:https?:\/\/|mailto:)[^\s<>()[\]]+/gi;
const BARE_EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi;
// Stops a sentence, not the address: "see https://a.b/c." links to /c.
const TRAILING_PUNCTUATION = /[.,;:!?'"]+$/;

const MAP_HOSTS =
  /^(?:maps\.app\.goo\.gl|maps\.google\.[a-z.]+|goo\.gl|maps\.apple\.com|(?:www\.)?openstreetmap\.org|osm\.org|(?:www\.)?waze\.com)$/i;

function isMapUrl(url: URL): boolean {
  if (url.hostname === 'goo.gl') {
    return url.pathname.startsWith('/maps');
  }
  if (/^(?:www\.)?google\.[a-z.]+$/i.test(url.hostname)) {
    return url.pathname.startsWith('/maps');
  }
  return MAP_HOSTS.test(url.hostname);
}

function linkAction(href: string): NoteAction | null {
  if (/^mailto:/i.test(href)) {
    return { kind: 'mail', href };
  }
  if (/^tel:/i.test(href)) {
    return { kind: 'call', href };
  }
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return null;
  }
  if (isMapUrl(url)) {
    return { kind: 'map', href };
  }
  return { kind: 'link', href, host: url.hostname.replace(/^www\./, '') };
}

interface Found {
  at: number;
  action: NoteAction;
}

/**
 * The first thing in a note's Markdown that can be acted on from its row:
 * a phone number to call, a map, an email address or a web link.
 */
export function noteAction(body: string, country?: string): NoteAction | null {
  const found: Found[] = [];
  // Links are blanked out before phone numbers are looked for, so digits in
  // an address are not read as a number.
  let rest = body;

  for (const match of body.matchAll(MARKDOWN_LINK)) {
    const action = linkAction(match[2] ?? '');
    if (action) {
      found.push({ at: match.index, action });
    }
    rest = blank(rest, match.index, match[0].length);
  }
  for (const match of rest.matchAll(BARE_URL)) {
    const href = match[0].replace(TRAILING_PUNCTUATION, '');
    const action = linkAction(href);
    if (action) {
      found.push({ at: match.index, action });
    }
    rest = blank(rest, match.index, match[0].length);
  }
  for (const match of rest.matchAll(BARE_EMAIL)) {
    found.push({
      at: match.index,
      action: { kind: 'mail', href: `mailto:${match[0]}` },
    });
    rest = blank(rest, match.index, match[0].length);
  }
  for (const range of phoneNumberRanges(rest, country)) {
    found.push({ at: range.from, action: { kind: 'call', href: range.href } });
  }

  found.sort((a, b) => a.at - b.at);
  return found[0]?.action ?? null;
}

function blank(text: string, from: number, length: number): string {
  return text.slice(0, from) + ' '.repeat(length) + text.slice(from + length);
}

/**
 * The first line of a note without Markdown marks, as a hint of what opens.
 * A line that is only an address is skipped: the row's action carries it.
 */
export function notePreview(body: string): string {
  for (const line of body.split('\n')) {
    const text = line
      .replace(/^\s*(?:[-*+]\s+(?:\[[ x]]\s+)?|\d+\.\s+|#+\s+|>\s*)/, '')
      .replace(MARKDOWN_LINK, (_, label: string, href: string) =>
        label === href ? '' : label,
      )
      .replace(BARE_URL, '')
      .replace(/[*_~`<>]/g, '')
      .trim();
    if (text) {
      return text;
    }
  }
  return '';
}
