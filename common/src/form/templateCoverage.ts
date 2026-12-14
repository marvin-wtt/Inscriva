import { QuestionBooleanModel, SurveyModel } from 'survey-core';
import type { Registration, TableColumnTemplate } from '../entities/index.js';
import { PATH_SEPARATOR, PATH_WILDCARD } from './answerPaths.js';
import type { EventDataTag } from './eventDataTypes.js';
import { answeredFields, type FormField } from './fields.js';
import { eventDataTypeOf, isConsent } from './properties/accessors.js';

/** A question of the form no table template shows. */
export interface UncoveredQuestion {
  /** Its answer path, as `emergency_contacts.*`. */
  path: string;
  /** Its title, under its page's and panels' titles. */
  label: string;
}

const FORM_PREFIX = 'data.';
const COMPUTED_PREFIX = 'computedData.';

// The tagged questions each computed field reads (`registration.columns.ts`).
// Any address column counts for the whole address.
const COMPUTED_TAGS: Readonly<
  Record<keyof Registration['computedData'], readonly EventDataTag[]>
> = {
  firstName: ['first_name'],
  lastName: ['last_name'],
  dateOfBirth: ['date_of_birth'],
  emails: ['email'],
  phoneNumbers: ['phone'],
  role: ['role'],
  gender: ['gender'],
  address: ['address', 'street', 'zip_code', 'city', 'country'],
  languageSkills: ['language_skills'],
};

// Answers no one looks up in a table: a signature is an image of a name, a
// consent is kept as proof with the registration, and a confirmation that
// must be ticked has but one answer. A permission kept as proof is a real
// answer, so it counts.
function needsNoTable(field: FormField): boolean {
  const { question } = field;

  return (
    question.getType() === 'signaturepad' ||
    isConsent(question) ||
    (question instanceof QuestionBooleanModel && question.requireTrue) ||
    // Hidden for good, not by a condition: never asked.
    (question.getPropertyValue('visible') === false && !question.visibleIf)
  );
}

/**
 * A path as its keys, entries and rows read alike: `contacts.*.phone` and
 * `contacts.0.phone` are both `contacts.phone`. Matched by keys, never by
 * text, so `contact` is no parent of `contacts`.
 */
function keysOf(path: string): string[] {
  return path
    .split(PATH_SEPARATOR)
    .filter((key) => key !== PATH_WILDCARD && !/^\d+$/.test(key));
}

function startsWith(path: readonly string[], prefix: readonly string[]) {
  return prefix.every((key, index) => path[index] === key);
}

// A column covers what it reads, the whole of a parent it reads (a list, a
// panel), and the question it reads a part of (an address's city).
function related(a: readonly string[], b: readonly string[]): boolean {
  return startsWith(a, b) || startsWith(b, a);
}

function plainLabel(label: string): string {
  return label
    .split(' > ')
    .filter((part) => part !== PATH_WILDCARD)
    .join(' > ');
}

/**
 * The questions of a form that none of the given templates shows: their
 * answers then appear only in a registration's form data. A column reading a
 * computed field (`computedData.firstName`) shows the questions tagged for
 * it. Where every question of a panel or list is left out, the panel or list
 * is named once instead of each of its questions. Expressions (`filter`,
 * `showIf`) show nothing, so they cover nothing.
 */
export function uncoveredQuestions(
  form: object,
  templates: readonly { columns: readonly TableColumnTemplate[] }[],
  locale?: string,
): UncoveredQuestion[] {
  const model = new SurveyModel(form);
  if (locale) {
    model.locale = locale;
  }

  const columnKeys: string[][] = [];
  const tags = new Set<string>();
  for (const { field } of templates.flatMap((template) => template.columns)) {
    if (field.startsWith(FORM_PREFIX)) {
      columnKeys.push(keysOf(field.slice(FORM_PREFIX.length)));
    } else if (field.startsWith(COMPUTED_PREFIX)) {
      const [computed = ''] = field
        .slice(COMPUTED_PREFIX.length)
        .split(PATH_SEPARATOR);
      (COMPUTED_TAGS as Record<string, readonly string[] | undefined>)[
        computed
      ]?.forEach((tag) => tags.add(tag));
    }
  }

  const fields = answeredFields(model).map((field) => ({
    field,
    keys: keysOf(field.value),
  }));

  // A tagged question a computed column shows counts as a column of its own.
  for (const { field, keys } of fields) {
    const tag = eventDataTypeOf(field.question);
    if (tag && tags.has(tag)) {
      columnKeys.push(keys);
    }
  }

  const skipped = fields
    .filter(({ field }) => needsNoTable(field))
    .map(({ keys }) => keys);
  const shown = fields.filter(
    ({ keys }) => !skipped.some((prefix) => startsWith(keys, prefix)),
  );
  // The answers themselves: fields no other field lies below.
  const leaves = shown.filter(
    ({ keys }) =>
      !shown.some(
        (other) =>
          other.keys.length > keys.length && startsWith(other.keys, keys),
      ),
  );
  const isCovered = (keys: readonly string[]) =>
    columnKeys.some((column) => related(column, keys));

  const uncovered: UncoveredQuestion[] = [];
  const reported: string[][] = [];
  // Parents come before their children: a parent all of whose answers are
  // left out is named, and its children are not.
  for (const { field, keys } of shown) {
    if (reported.some((prefix) => startsWith(keys, prefix))) {
      continue;
    }
    const answers = leaves.filter((leaf) => startsWith(leaf.keys, keys));
    if (answers.length > 0 && answers.every((leaf) => !isCovered(leaf.keys))) {
      reported.push(keys);
      uncovered.push({ path: field.value, label: plainLabel(field.label) });
    }
  }

  return uncovered;
}
