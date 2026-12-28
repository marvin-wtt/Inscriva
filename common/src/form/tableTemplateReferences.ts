import { type Question, SurveyModel } from 'survey-core';
import {
  type InternalField,
  TABLE_COMPUTED_FIELDS,
  TABLE_META_FIELDS,
  type Registration,
  type TableColumnTemplate,
  type TableTemplate,
} from '../entities/index.js';
import {
  fieldQuestions,
  hasPath,
  pathSet,
  questionsAtPath,
  storedPaths,
  storedValues,
} from './fields.js';
import { valuesAtPath } from './answerPaths.js';
import { internalFieldPath, isInternalFieldPath } from './internalFields.js';

/** `registrations` counts those that still hold the field or value. */
export type TableTemplateIssue =
  | {
      code: 'field/unknown';
      column: string;
      field: string;
      registrations?: number;
    }
  | {
      code: 'value/unknown';
      column: string;
      field: string;
      value: string;
      registrations?: number;
    }
  | { code: 'sort/unknown'; column: string };

const FORM_PREFIX = 'data.';
const COMPUTED_PREFIX = 'computedData.';

// Everything a row has, beyond what the column picker offers.
const ROW_FIELDS = [
  ...TABLE_META_FIELDS,
  'id',
  'locale',
  'updatedAt',
] as const satisfies readonly (keyof Registration)[];
const COMPUTED_FIELDS = [...TABLE_COMPUTED_FIELDS, 'phoneNumbers.*'];

function mappedValues(column: TableColumnTemplate): string[] {
  if (column.renderAs !== 'icon_mapping') {
    return [];
  }

  const mappings = column.renderOptions?.mappings;
  if (!Array.isArray(mappings)) {
    return [];
  }

  return mappings.flatMap((mapping: unknown) => {
    const value = (mapping as { value?: unknown } | null)?.value;
    return typeof value === 'string' || typeof value === 'number'
      ? [String(value)]
      : [];
  });
}

/**
 * Finds table template references the event can't satisfy: fields neither its
 * form nor its internal fields have and icon-mapped values none of its choices store. Expressions
 * (`filter`, `showIf`, `hideIf`) aren't checked. With registrations given, an
 * issue counts those that still hold the field or value from an older form.
 */
export class TableTemplateReferenceChecker {
  private readonly formFields: Set<string>;
  private readonly questions: ReadonlyMap<string, readonly Question[]>;
  private readonly computedFields = pathSet(COMPUTED_FIELDS);
  private readonly rowFields = new Set<string>(ROW_FIELDS);
  private readonly internalPaths: ReadonlySet<string>;
  private readonly usage = new Map<string, number>();

  constructor(
    form: object,
    internalFields: readonly Pick<InternalField, 'key' | 'type'>[],
    private readonly registrations: readonly object[] = [],
  ) {
    const model = new SurveyModel(form);
    this.questions = fieldQuestions(model);
    this.formFields = storedPaths(model, this.questions);
    this.internalPaths = new Set(internalFields.map(internalFieldPath));
  }

  check(template: Pick<TableTemplate, 'columns' | 'sortBy'>) {
    return [
      ...template.columns.flatMap((column) => this.checkColumn(column)),
      ...this.checkSort(template),
    ];
  }

  checkSort(
    template: Pick<TableTemplate, 'columns' | 'sortBy'>,
  ): TableTemplateIssue[] {
    const sortBy = template.sortBy;
    if (!sortBy || template.columns.some((column) => column.name === sortBy)) {
      return [];
    }

    return [{ code: 'sort/unknown', column: sortBy }];
  }

  checkColumn(column: TableColumnTemplate): TableTemplateIssue[] {
    const { name, field } = column;
    if (!field) {
      return [];
    }

    if (!this.knowsField(field)) {
      return [
        { code: 'field/unknown', column: name, field, ...this.inUse(field) },
      ];
    }

    if (!field.startsWith(FORM_PREFIX)) {
      return [];
    }

    const allowed = storedValues(
      questionsAtPath(this.questions, field.slice(FORM_PREFIX.length)),
    );
    if (!allowed) {
      return [];
    }

    return mappedValues(column)
      .filter((value) => !allowed.has(value))
      .map((value) => ({
        code: 'value/unknown',
        column: name,
        field,
        value,
        ...this.inUse(field, value),
      }));
  }

  private knowsField(field: string): boolean {
    if (isInternalFieldPath(field)) {
      return this.internalPaths.has(field);
    }

    const [known, path] = field.startsWith(FORM_PREFIX)
      ? [this.formFields, field.slice(FORM_PREFIX.length)]
      : field.startsWith(COMPUTED_PREFIX)
        ? [this.computedFields, field.slice(COMPUTED_PREFIX.length)]
        : [this.rowFields, field];

    return hasPath(known, path);
  }

  // How many registrations hold the field, or that value in it.
  private inUse(field: string, value?: string): { registrations?: number } {
    const key = value === undefined ? field : `${field}\u0000${value}`;
    let count = this.usage.get(key);
    if (count === undefined) {
      count = this.registrations.filter((registration) => {
        const values = valuesAtPath(field, registration);
        return value === undefined
          ? values.length > 0
          : values.some((entry) => String(entry) === value);
      }).length;
      this.usage.set(key, count);
    }

    return count > 0 ? { registrations: count } : {};
  }
}
