import { SurveyModel, type Question } from 'survey-core';
import type {
  MessageTemplate,
  RegistrationMessagePath,
} from '../entities/index.js';
// Registers the platform's questions and properties; without them a form
// reads without its privacy and role tags.
import '../form/index.js';
import {
  fieldQuestions,
  hasPath,
  pathSet,
  questionsAtPath,
  storedPaths,
  storedValues,
} from '../form/fields.js';
import { eventDataTypeOf } from '../form/properties/accessors.js';
import { specialCategoryFieldTest } from '../form/purgedFields.js';
import { readTemplate, type TemplateReference } from './templateReader.js';

export type MessageTemplateIssue =
  /** Can't be rendered, so no email is sent. */
  | { code: 'syntax/invalid' }
  | { code: 'variable/unknown'; path: string }
  /** `field` as the form knows it, without the template's prefix. */
  | { code: 'field/unknown'; field: string }
  /** Tagged as a special category, so cleared before a mail is rendered. */
  | { code: 'field/sensitive'; field: string }
  | { code: 'value/unknown'; field: string; value: string };

const DATA_PREFIX = 'registration.data.';
const STORED_DATA_PREFIX = 'registration.values.data.';
const ROLE_VALUE = 'registration.values.role';
// Staff-entered: no form defines the fields.
const FREE_PREFIX = 'registration.customData.';

type FixedPath = Exclude<
  RegistrationMessagePath,
  | `${typeof DATA_PREFIX}${string}`
  | `${typeof STORED_DATA_PREFIX}${string}`
  | `${typeof FREE_PREFIX}${string}`
  | `${string}[${string}`
>;

// A record, so a value added to the context must be added here too.
const FIXED_PATHS: Record<FixedPath, true> = {
  'event.name': true,
  'event.organizer': true,
  'event.contactEmail': true,
  'event.countries': true,
  'event.startAt': true,
  'event.endAt': true,
  'event.minAge': true,
  'event.maxAge': true,
  'event.maxParticipants': true,
  'event.location': true,
  'event.price': true,
  'event.priceWithCurrency': true,
  'registration.id': true,
  'registration.computedData.firstName': true,
  'registration.computedData.lastName': true,
  'registration.computedData.dateOfBirth': true,
  'registration.computedData.gender': true,
  'registration.computedData.address.street': true,
  'registration.computedData.address.city': true,
  'registration.computedData.address.zipCode': true,
  'registration.computedData.address.country': true,
  'registration.computedData.role': true,
  'registration.computedData.emails': true,
  'registration.computedData.phoneNumbers': true,
  'registration.changes': true,
  'registration.status': true,
  'registration.price': true,
  'registration.priceWithCurrency': true,
  'registration.reference': true,
  'registration.locale': true,
  'registration.group': true,
  'registration.values.role': true,
  'registration.values.group': true,
  'registration.createdAt': true,
  'registration.updatedAt': true,
  'payment.amount': true,
  'payment.amountWithCurrency': true,
  'payment.paidOn': true,
  'payment.outstanding': true,
  'payment.outstandingWithCurrency': true,
};

const KNOWN_PATHS = pathSet([
  ...Object.keys(FIXED_PATHS),
  'registration.computedData.emails.*',
  'registration.computedData.phoneNumbers.*',
  'registration.data',
  'registration.values.data',
  'registration.customData',
]);

const LENGTH_SUFFIX = '.length';

/**
 * Finds what a message template refers to that the event's form can't
 * satisfy: the email then goes out with a gap, or with the wrong branch of a
 * condition.
 */
export class MessageTemplateReferenceChecker {
  private readonly questions: ReadonlyMap<string, readonly Question[]>;
  private readonly formFields: ReadonlySet<string>;
  private readonly roles: ReadonlySet<string> | undefined;
  private readonly isSensitive: (field: string) => boolean;

  constructor(form: object) {
    const model = new SurveyModel(form);
    this.questions = fieldQuestions(model);
    this.formFields = storedPaths(model, this.questions);
    this.roles = roleValues(model, this.questions);
    this.isSensitive = specialCategoryFieldTest(form);
  }

  check({
    subject,
    body,
  }: Pick<MessageTemplate, 'subject' | 'body'>): MessageTemplateIssue[] {
    return unique([...this.checkSource(subject), ...this.checkSource(body)]);
  }

  /** The issues of one text, or of a part that can be rendered on its own. */
  checkSource(source: string): MessageTemplateIssue[] {
    const references = readTemplate(source);

    return references
      ? unique(
          references
            .map((reference) => this.checkReference(reference))
            .filter((issue) => issue !== undefined),
        )
      : [{ code: 'syntax/invalid' }];
  }

  private checkReference({
    path,
    comparedWith,
  }: TemplateReference): MessageTemplateIssue | undefined {
    if (path.startsWith(FREE_PREFIX)) {
      return undefined;
    }

    const field = formField(path);
    if (field === undefined && !knows(KNOWN_PATHS, path)) {
      return { code: 'variable/unknown', path };
    }
    if (field !== undefined && !knows(this.formFields, field)) {
      return { code: 'field/unknown', field };
    }
    if (field !== undefined && this.isSensitive(field)) {
      return { code: 'field/sensitive', field };
    }

    const allowed = this.valuesOf(path);
    return comparedWith === undefined || !allowed || allowed.has(comparedWith)
      ? undefined
      : { code: 'value/unknown', field: field ?? 'role', value: comparedWith };
  }

  // Only stored values: the printed ones are labels in the reader's language.
  private valuesOf(path: string): ReadonlySet<string> | undefined {
    if (path === ROLE_VALUE) {
      return this.roles;
    }

    return path.startsWith(STORED_DATA_PREFIX)
      ? valuesOfAll(
          questionsAtPath(
            this.questions,
            path.slice(STORED_DATA_PREFIX.length),
          ),
        )
      : undefined;
  }
}

function formField(path: string): string | undefined {
  const prefix = [DATA_PREFIX, STORED_DATA_PREFIX].find((p) =>
    path.startsWith(p),
  );

  return prefix && path.slice(prefix.length);
}

function knows(paths: ReadonlySet<string>, path: string): boolean {
  return (
    hasPath(paths, path) ||
    (path.endsWith(LENGTH_SUFFIX) &&
      hasPath(paths, path.slice(0, -LENGTH_SUFFIX.length)))
  );
}

/** What any of the questions can store, or undefined when one isn't limited. */
function valuesOfAll(
  questions: readonly Question[],
): ReadonlySet<string> | undefined {
  const values = questions.map(storedValues);

  return values.length > 0 && values.every((set) => set !== undefined)
    ? new Set(values.flatMap((set) => [...set]))
    : undefined;
}

/** The roles the form can store, or undefined when it doesn't limit them. */
function roleValues(
  model: SurveyModel,
  index: ReadonlyMap<string, readonly Question[]>,
): ReadonlySet<string> | undefined {
  return valuesOfAll(
    model
      .getAllQuestions(false, undefined, true)
      .filter((question) => eventDataTypeOf(question) === 'role')
      // By the index: a composite question's choices are its inner question's.
      .flatMap((question) => index.get(question.getValueName()) ?? [question]),
  );
}

function unique(issues: MessageTemplateIssue[]): MessageTemplateIssue[] {
  return [
    ...new Map(issues.map((issue) => [JSON.stringify(issue), issue])).values(),
  ];
}
