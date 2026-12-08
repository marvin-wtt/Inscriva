import {
  type Base,
  MatrixDropdownColumn,
  type Question,
  QuestionMatrixDropdownModel,
  QuestionMatrixDynamicModel,
  QuestionPanelDynamicModel,
  type SurveyModel,
} from 'survey-core';
import { PAYMENT_AMOUNT_TAG } from '../utils/amountDue.js';
import { isEventDataTag, type EventDataTag } from './eventDataTypes.js';
import {
  EVENT_DATA_TYPE_PROPERTY,
  eventDataTypeOf,
} from './properties/accessors.js';
import { groupLanguages } from '../utils/languages.js';
import {
  askedLanguagesOf,
  LANGUAGE_SKILLS_TYPE,
} from './questions/languageSkills.question.js';

/** What the registration lists, the emails and the team tools rely on. */
export const ESSENTIAL_DATA_TAGS = [
  'first_name',
  'last_name',
  'email',
] as const satisfies readonly EventDataTag[];

export type EssentialDataTag = (typeof ESSENTIAL_DATA_TAGS)[number];

const ESSENTIAL = new Set<string>(ESSENTIAL_DATA_TAGS);

/** Data some features use when the form asks for it; any tag of a group does. */
export const SUPPLEMENTARY_DATA = {
  date_of_birth: ['date_of_birth'],
  gender: ['gender'],
  role: ['role'],
  address: ['address', 'street', 'zip_code', 'city', 'country'],
  phone: ['phone'],
  // Only where the event's groups speak more than one language.
  language_skills: ['language_skills'],
} as const satisfies Record<string, readonly EventDataTag[]>;

export type SupplementaryData = keyof typeof SUPPLEMENTARY_DATA;

// Read from every tagged question; any other tag from the first answer only.
const MULTI_VALUE_TAGS = new Set<string>([
  'email',
  'phone',
  'roommate_wish',
  PAYMENT_AMOUNT_TAG,
]);

export type DataQuestionIssueKind =
  /** Essential data the question collects, but may be left without. */
  | 'optional'
  /** Hidden for good, so it never collects its essential data. */
  | 'hidden'
  /** Never read: an earlier question with its single-value tag is always answered. */
  | 'duplicate'
  /** A tag the platform doesn't know. */
  | 'unknown'
  /** The legacy `name` tag, which fills no column. */
  | 'legacy';

export type DataElement = Question | MatrixDropdownColumn;

/** The setting that keeps the data from being collected, where to change it. */
export interface DataIssueCause {
  /** The element itself, or the panel, page, dynamic panel or matrix holding it. */
  element: Base;
  property:
    | 'isRequired'
    | 'requiredIf'
    | 'visibleIf'
    | 'visible'
    | 'minPanelCount'
    | 'minRowCount'
    | 'rows'
    | typeof EVENT_DATA_TYPE_PROPERTY;
}

export interface DataQuestionIssue {
  element: DataElement;
  /** The question showing it: the element, or the matrix of a column. */
  question: Question;
  kind: DataQuestionIssueKind;
  tag: string;
  cause: DataIssueCause;
}

export interface FormDataCoverage {
  /** Essential data no shown question collects. */
  missing: EssentialDataTag[];
  /** Supplementary data no shown question collects. */
  uncollected: SupplementaryData[];
  questions: DataQuestionIssue[];
  /**
   * Languages of the event's groups no shown language skills question asks —
   * as when a group was added after the question. Empty without one.
   */
  unaskedLanguages: string[];
}

/** What the form is checked against beyond itself. */
export interface DataCoverageContext {
  /** The event's groups; without them, nothing depends on its languages. */
  countries?: readonly string[];
}

interface Tagged {
  element: DataElement | null;
  tag: string;
  /** What hides it for good, if anything. */
  hiddenBy: DataIssueCause | null;
  /** What may leave it empty, if anything; conditions are not evaluated. */
  emptyBy: DataIssueCause | null;
}

const isSet = (value: unknown) => typeof value === 'string' && !!value.trim();

/** A column keeps the question properties in its JSON, not its own values. */
function tagOf(element: DataElement): string | undefined {
  if (!(element instanceof MatrixDropdownColumn)) {
    return eventDataTypeOf(element);
  }
  const tag = (element.toJSON() as Record<string, unknown>)[
    EVENT_DATA_TYPE_PROPERTY
  ];
  return typeof tag === 'string' && tag ? tag : undefined;
}

function ownerOf(element: DataElement): Question {
  return element instanceof MatrixDropdownColumn
    ? (element.colOwner as unknown as Question)
    : element;
}

/** The setting that lets a dynamic panel or matrix hold no entry, if any. */
function entriesCause(container: Base): DataIssueCause | null {
  if (container instanceof QuestionPanelDynamicModel) {
    return container.isRequired || container.minPanelCount > 0
      ? null
      : { element: container, property: 'minPanelCount' };
  }
  if (container instanceof QuestionMatrixDynamicModel) {
    return container.isRequired || container.minRowCount > 0
      ? null
      : { element: container, property: 'minRowCount' };
  }
  if (container instanceof QuestionMatrixDropdownModel) {
    return container.rows.length > 0
      ? null
      : { element: container, property: 'rows' };
  }
  return null;
}

/** The panel, page, dynamic panel or matrix holding an element. */
function enclosingOf(element: Base): Base | null {
  if (element instanceof MatrixDropdownColumn) {
    return element.colOwner as unknown as Base;
  }
  // Typed as always set, but null at the top and on a template panel.
  const { parent, parentQuestion } = element as unknown as {
    parent: Base | null;
    parentQuestion: Base | null;
  };
  return parent ?? parentQuestion;
}

/**
 * What hides the element for good, and the innermost condition or entry list
 * that may leave it out. Read off the properties, not `isVisible`: the
 * editor's survey shows every element.
 */
function visibilityOf(element: DataElement) {
  let hiddenBy: DataIssueCause | null = null;
  let leftOutBy: DataIssueCause | null = null;
  let current: Base | null = element;
  while (current) {
    const shown = current as Base & { visible?: boolean; visibleIf?: string };
    if (isSet(shown.visibleIf)) {
      leftOutBy ??= { element: current, property: 'visibleIf' };
    } else if (shown.visible === false) {
      hiddenBy ??= { element: current, property: 'visible' };
    }

    const next = enclosingOf(current);
    if (next) {
      leftOutBy ??= entriesCause(next);
    }
    current = next;
  }
  return { hiddenBy, leftOutBy };
}

function emptyCause(
  element: DataElement,
  leftOutBy: DataIssueCause | null,
): DataIssueCause | null {
  // An expression is computed, never left empty by the registrant.
  if (element.getType() === 'expression') {
    return leftOutBy;
  }
  if (element.requiredIf) {
    return { element, property: 'requiredIf' };
  }
  if (!element.isRequired) {
    return { element, property: 'isRequired' };
  }
  return leftOutBy;
}

function taggedElements(survey: SurveyModel): Tagged[] {
  const tagged: Tagged[] = [];
  // Design time: dynamic panel templates and matrix columns, each once.
  for (const element of survey.getAllQuestions(
    false,
    true,
    false,
  ) as DataElement[]) {
    const tag = tagOf(element);
    if (!tag) {
      continue;
    }
    const { hiddenBy, leftOutBy } = visibilityOf(element);
    tagged.push({
      element,
      tag,
      hiddenBy,
      emptyBy: hiddenBy ?? emptyCause(element, leftOutBy),
    });
  }

  // Calculated values take the tag too; computed, so never left empty.
  for (const value of survey.calculatedValues) {
    const tag = eventDataTypeOf(value);
    if (tag) {
      tagged.push({ element: null, tag, hiddenBy: null, emptyBy: null });
    }
  }

  return tagged;
}

function kindOf(
  tag: string,
  state: { hidden: boolean; shadowed: boolean; optional: boolean },
): DataQuestionIssueKind | null {
  if (!isEventDataTag(tag)) {
    return 'unknown';
  }
  if (tag === 'name') {
    return 'legacy';
  }
  if (state.shadowed && !MULTI_VALUE_TAGS.has(tag)) {
    return 'duplicate';
  }
  if (!ESSENTIAL.has(tag)) {
    return null;
  }
  if (state.hidden) {
    return 'hidden';
  }
  return state.optional ? 'optional' : null;
}

/** The setting behind a hidden or optional question; else its own tag. */
function causeOf(
  kind: DataQuestionIssueKind,
  { hiddenBy, emptyBy }: Pick<Tagged, 'hiddenBy' | 'emptyBy'>,
): DataIssueCause | null {
  if (kind === 'hidden') {
    return hiddenBy;
  }
  return kind === 'optional' ? emptyBy : null;
}

/**
 * How reliably a form collects the data the platform reads off its tagged
 * questions (`eventDataType`). Conditions are not evaluated: a question shown
 * or required only under one counts as one that may be left empty. Hints only,
 * nothing is refused for them.
 */
export function formDataCoverage(
  survey: SurveyModel,
  context: DataCoverageContext = {},
): FormDataCoverage {
  const tagged = taggedElements(survey);
  const shown = tagged.filter((question) => !question.hiddenBy);
  const collects = (tags: readonly string[]) =>
    shown.some((question) => tags.includes(question.tag));

  // Language skills matter where the groups speak several languages.
  const languages = groupLanguages(context.countries ?? []);
  const multilingual = languages.length > 1;
  const applies = (data: SupplementaryData) =>
    data !== 'language_skills' || multilingual;

  const missing = ESSENTIAL_DATA_TAGS.filter((tag) => !collects([tag]));
  const uncollected = (
    Object.keys(SUPPLEMENTARY_DATA) as SupplementaryData[]
  ).filter((data) => applies(data) && !collects(SUPPLEMENTARY_DATA[data]));
  const unaskedLanguages = multilingual ? unasked(languages, shown) : [];

  const answered = new Set(
    tagged.filter((question) => !question.emptyBy).map(({ tag }) => tag),
  );
  const answeredBefore = new Set<string>();
  const questions: DataQuestionIssue[] = [];

  for (const { element, tag, hiddenBy, emptyBy } of tagged) {
    const shadowed = answeredBefore.has(tag);
    if (!emptyBy) {
      answeredBefore.add(tag);
    }
    if (!element) {
      continue;
    }

    const kind = kindOf(tag, {
      hidden: !!hiddenBy,
      shadowed,
      optional: !answered.has(tag),
    });
    if (!kind) {
      continue;
    }
    const cause = causeOf(kind, { hiddenBy, emptyBy }) ?? {
      element,
      property: EVENT_DATA_TYPE_PROPERTY,
    };
    questions.push({ element, question: ownerOf(element), kind, tag, cause });
  }

  return { missing, uncollected, questions, unaskedLanguages };
}

/** The languages no shown language skills question asks; none without one. */
function unasked(languages: string[], shown: Tagged[]): string[] {
  const questions = shown
    .map(({ element }) => element)
    .filter(
      (element): element is Question =>
        !!element &&
        !(element instanceof MatrixDropdownColumn) &&
        element.getType() === LANGUAGE_SKILLS_TYPE,
    );
  if (questions.length === 0) {
    return [];
  }

  const asked = new Set(questions.flatMap(askedLanguagesOf));
  return languages.filter((language) => !asked.has(language));
}
