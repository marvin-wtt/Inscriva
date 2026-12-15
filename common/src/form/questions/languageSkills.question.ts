import {
  type ICustomQuestionTypeConfiguration,
  type IJsonPropertyInfo,
  type Question,
  type QuestionMatrixDropdownModel,
  Serializer,
} from 'survey-core';
import { APP_LOCALES } from '../../locales.js';
import { LANGUAGE_LEVELS } from '../../entities/index.js';
import { LANGUAGE_LEVEL_LABELS } from '../../domain/registration/languageSkills.js';
import { isLanguageCode, languageName } from '../../utils/index.js';
import {
  REGISTRATION_PROPERTY_CATEGORY,
  REGISTRATION_PROPERTY_CATEGORY_INDEX,
} from '../properties/category.js';
import { defaultDataType } from '../properties/eventDataType.js';

export const LANGUAGE_SKILLS_TYPE = 'language_skills';

/** The property grid editor the frontend registers for a language list. */
export const LANGUAGES_EDITOR = 'languages';

/**
 * The languages asked about, in order, as ISO 639-1 codes. Stored in the form:
 * filled from the event's groups when the question is created, then the
 * author's to change — a group added later doesn't change a form.
 */
export const LANGUAGES_PROPERTY = 'languages';

const languagesProperty: IJsonPropertyInfo = {
  name: LANGUAGES_PROPERTY,
  type: LANGUAGES_EDITOR,
  default: [],
  isRequired: false,
  category: REGISTRATION_PROPERTY_CATEGORY,
  categoryIndex: REGISTRATION_PROPERTY_CATEGORY_INDEX,
  visibleIndex: 1,
};

/** Whether every language needs a level; named as on a SurveyJS matrix. */
const EACH_ROW_REQUIRED = 'eachRowRequired';

const eachRowRequiredProperty: IJsonPropertyInfo = {
  name: `${EACH_ROW_REQUIRED}:boolean`,
  default: false,
  category: 'validation',
};

/** The single dropdown column each language's level is chosen in. */
const LEVEL_COLUMN = 'level';

/** The languages a language skills question asks about. */
export function askedLanguagesOf(question: Question): string[] {
  const value: unknown = question.getPropertyValue(LANGUAGES_PROPERTY);

  return Array.isArray(value) ? [...new Set(value.filter(isLanguageCode))] : [];
}

// Each language by its name in every app locale; SurveyJS picks the locale.
const languageRow = (code: string) => ({
  value: code,
  text: Object.fromEntries(
    APP_LOCALES.map((locale) => [locale, languageName(code, locale)]),
  ),
});

function contentOf(
  question: Question,
): QuestionMatrixDropdownModel | undefined {
  return (
    question as Question & { contentQuestion?: QuestionMatrixDropdownModel }
  ).contentQuestion;
}

function updateRows(question: Question) {
  const content = contentOf(question);
  if (content) {
    content.rows = askedLanguagesOf(question).map(languageRow);
  }
  (question as unknown as { onVisibleChanged(): void }).onVisibleChanged();
}

// Without languages there is nothing to answer: hidden, so a required one
// can't block the form. Not through `visible`, which the form would save.
function hideWithoutLanguages(question: Question) {
  const target = question as unknown as { isVisibleCore(): boolean };
  const isVisibleCore = target.isVisibleCore.bind(question);
  target.isVisibleCore = () =>
    isVisibleCore() && askedLanguagesOf(question).length > 0;
}

function updateRequired(question: Question) {
  const column = contentOf(question)?.getColumnByName(LEVEL_COLUMN);
  if (column) {
    column.isRequired = !!question.getPropertyValue(EACH_ROW_REQUIRED);
  }
}

type Stored = Partial<Record<string, string>>;
type Cells = Partial<Record<string, { [LEVEL_COLUMN]?: string }>>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * One dropdown per language rather than a radio grid: five level columns
 * don't fit a phone, a dropdown does at any width. The answer stays stored
 * flat, `{ de: 'native' }`, as the grid's was.
 */
const languageSkills: ICustomQuestionTypeConfiguration = {
  name: LANGUAGE_SKILLS_TYPE,
  questionJSON: {
    type: 'matrixdropdown',
    showHeader: false,
    columns: [
      {
        name: LEVEL_COLUMN,
        cellType: 'dropdown',
        choices: LANGUAGE_LEVELS.map((level) => ({
          value: level,
          text: LANGUAGE_LEVEL_LABELS[level],
        })),
      },
    ],
    rows: [],
  },
  onInit() {
    // The only tag that fits, so the author needn't set it.
    Serializer.addProperty(
      LANGUAGE_SKILLS_TYPE,
      defaultDataType(LANGUAGE_SKILLS_TYPE),
    );
    Serializer.addProperty(LANGUAGE_SKILLS_TYPE, languagesProperty);
    Serializer.addProperty(LANGUAGE_SKILLS_TYPE, eachRowRequiredProperty);
  },
  onCreated(question) {
    hideWithoutLanguages(question);
  },
  onLoaded(question) {
    updateRows(question);
    updateRequired(question);
  },
  onPropertyChanged(question, propertyName) {
    if (propertyName === LANGUAGES_PROPERTY) {
      updateRows(question);
    }
    if (propertyName === EACH_ROW_REQUIRED) {
      updateRequired(question);
    }
  },
  valueToQuestion(value: unknown): Cells | undefined {
    if (!isRecord(value)) {
      return undefined;
    }
    return Object.fromEntries(
      Object.entries(value).map(([language, level]) => [
        language,
        { [LEVEL_COLUMN]: level as string },
      ]),
    );
  },
  valueFromQuestion(value: unknown): Stored | undefined {
    if (!isRecord(value)) {
      return undefined;
    }
    const entries = Object.entries(value).flatMap(([language, cells]) => {
      const level = isRecord(cells) ? cells[LEVEL_COLUMN] : undefined;
      return typeof level === 'string' ? [[language, level] as const] : [];
    });
    return entries.length > 0 ? Object.fromEntries(entries) : undefined;
  },
};

export default languageSkills;
