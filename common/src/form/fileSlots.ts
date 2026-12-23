import type { SurveyModel } from 'survey-core';
import { FILE_VARIABLE } from './files.js';

const FILE_PREFIX = `${FILE_VARIABLE}.`;
// SurveyJS trims a placeholder's name, so `{ _file.toc }` links too.
const FILE_PLACEHOLDER = /\{\s*_file\.([^{}\s"]+)\s*\}/g;

export interface FileSlotOptions {
  /** Without one, the server picks by the browser's Accept-Language. */
  locale?: string | undefined;
  /** Without one, the server uses the event's only group, if it has one. */
  group?: string | null | undefined;
}

/**
 * Where a `{_file.<slot>}` placeholder links: the route that serves the slot's
 * file once opened, so nothing is fetched to write it. Root-relative, so the
 * browser and the server write the same link — consent texts holding one are
 * compared exactly (architecture/privacy.md, 5).
 */
export function fileSlotPath(
  eventId: string,
  slot: string,
  options: FileSlotOptions = {},
): string {
  const params = new URLSearchParams();
  if (options.locale) {
    params.set('locale', options.locale);
  }
  if (options.group) {
    params.set('group', options.group);
  }
  const query = params.toString();

  return `${slotBase(eventId, slot)}${query ? `?${query}` : ''}`;
}

/**
 * The locale a form's file links name. SurveyJS keeps its default locale as an
 * empty string, and a link without one is served by the browser's language.
 */
export function fileLinkLocale(surveyLocale: string): string {
  return surveyLocale || 'en';
}

const slotBase = (eventId: string, slot: string) =>
  `/api/v1/events/${eventId}/files/slots/${slot}/`;

/** The slots a form links to through `{_file.<slot>}`. */
export function formFileSlots(form: unknown): string[] {
  const slots = new Set<string>();
  for (const [, slot] of JSON.stringify(form ?? null).matchAll(
    FILE_PLACEHOLDER,
  )) {
    if (slot) {
      slots.add(slot);
    }
  }

  return [...slots].sort();
}

/** The slots among `slots` that `texts` link to (`fileSlotPath`). */
export function linkedFileSlots(
  texts: string[],
  eventId: string,
  slots: Iterable<string>,
): string[] {
  return [...slots].filter((slot) =>
    texts.some((text) => text.includes(slotBase(eventId, slot))),
  );
}

/**
 * Resolves `{_file.<slot>}` placeholders through `resolveUrl`, for the form's
 * locale and group (`{event.group}`, fixed for the form's lifetime).
 */
export function addFileSlotResolver(
  model: SurveyModel,
  resolveUrl: (slot: string, locale: string, group: string | null) => string,
): void {
  model.onProcessDynamicText.add((sender, options) => {
    if (options.isExists || !options.name.startsWith(FILE_PREFIX)) {
      return;
    }
    const group: unknown = sender.getVariable('event.group');
    options.value = resolveUrl(
      options.name.slice(FILE_PREFIX.length),
      fileLinkLocale(sender.locale),
      typeof group === 'string' ? group : null,
    );
  });
}
