import camp from './camp/index.js';
import seminar from './seminar/index.js';
import general from './general/index.js';
import type { EventPreset } from './types.js';
import {
  localeForCountry,
  localesForCountries,
} from '@inscriva/common/locales';
import { type PageModel, type Question, SurveyModel } from 'survey-core';
import {
  LANGUAGE_SKILLS_TYPE,
  LANGUAGES_PROPERTY,
} from '@inscriva/common/form';
import { groupLanguages } from '@inscriva/common/utils';
import type { EventPresetName, Translatable } from '@inscriva/common/entities';

export const EVENT_PRESETS: Record<EventPresetName, EventPreset> = {
  camp,
  seminar,
  general,
};

function filterTranslatedValue(value: unknown, locales: string[]): unknown {
  if (typeof value !== 'object' || value === null) {
    return value;
  }

  const entries = Object.entries(value as Record<string, unknown>).filter(
    ([locale]) => locales.includes(locale),
  );

  // Never drop every translation - fall back to the untouched value instead.
  return entries.length > 0 ? Object.fromEntries(entries) : value;
}

function filterTableTemplateLocales(
  tableTemplates: Record<string, unknown>[],
  locales: string[],
): Record<string, unknown>[] {
  return tableTemplates.map((template) => {
    const columns = Array.isArray(template.columns)
      ? template.columns.map((column: unknown) => {
          if (typeof column !== 'object' || column === null) {
            return column;
          }

          return {
            ...column,
            label: filterTranslatedValue(
              (column as Record<string, unknown>).label,
              locales,
            ),
          };
        })
      : template.columns;

    return {
      ...template,
      title: filterTranslatedValue(template.title, locales),
      columns,
    };
  });
}

export function getEventPreset(
  name: EventPresetName | null | undefined,
  locales?: string[],
): EventPreset {
  const preset = name ? EVENT_PRESETS[name] : EVENT_PRESETS.camp;

  if (!locales || locales.length === 0) {
    return preset;
  }

  const model = new SurveyModel(preset.form);
  const form = model.toJSON({ locales: ['default', ...locales] }) as Record<
    string,
    unknown
  >;

  const tableTemplates = filterTableTemplateLocales(
    preset.tableTemplates,
    locales,
  );

  const internalFields = preset.internalFields?.map((field) => ({
    ...field,
    label: filterTranslatedValue(field.label, locales) as Translatable,
  }));

  return {
    ...preset,
    form,
    tableTemplates,
    ...(internalFields ? { internalFields } : {}),
  };
}

export function defaultMessageTemplatesForCountries(
  countries: string[],
  presetName?: EventPresetName | null,
) {
  return messageTemplatesForCountries(
    getEventPreset(presetName).messageTemplates,
    countries,
  );
}

function messageTemplatesForCountries(
  templates: EventPreset['messageTemplates'],
  countries: string[],
) {
  return countries.flatMap((group) => {
    const code = localeForCountry(group);

    return Object.entries(templates).map(([trigger, { subject, body }]) => ({
      trigger,
      group,
      subject: subject[code],
      body: body[code],
    }));
  });
}

export function defaultSettingsForPreset(preset: EventPreset) {
  return Object.entries(preset.settings ?? {}).map(([key, data]) => ({
    key,
    data,
  }));
}

/**
 * A preset's language skills questions, asking the languages of the event's
 * groups — or left out when those share one. Filled in once: from then on the
 * form is its author's, and a group added later changes no question.
 */
export function withGroupLanguages(
  form: Record<string, unknown>,
  countries: string[],
): Record<string, unknown> {
  const model = new SurveyModel(form);
  const questions = model
    .getAllQuestions(false, undefined, true)
    .filter((question) => question.getType() === LANGUAGE_SKILLS_TYPE);
  if (questions.length === 0) {
    return form;
  }

  const languages = groupLanguages(countries);
  for (const question of questions) {
    if (languages.length < 2) {
      remove(model, question);
    } else {
      question.setPropertyValue(LANGUAGES_PROPERTY, languages);
    }
  }

  return model.toJSON() as Record<string, unknown>;
}

function remove(model: SurveyModel, question: Question) {
  // Typed as always set, but null outside a page or panel.
  const parent = question.parent as Question['parent'] | null;
  const page = question.page as PageModel | null;
  parent?.removeElement(question);

  // A page the question had to itself goes with it.
  if (page?.elements.length === 0) {
    model.removePage(page);
  }
}

/** Everything a preset contributes to a new event, in the event's languages. */
export function presetSeed(
  name: EventPresetName | null | undefined,
  countries: string[],
) {
  const preset = getEventPreset(name, localesForCountries(countries));

  return {
    form: withGroupLanguages(preset.form, countries),
    themes: preset.themes,
    tableTemplates: preset.tableTemplates.map((data) => ({ data })),
    internalFields: preset.internalFields ?? [],
    messageTemplates: messageTemplatesForCountries(
      preset.messageTemplates,
      countries,
    ),
    settings: defaultSettingsForPreset(preset),
  };
}
