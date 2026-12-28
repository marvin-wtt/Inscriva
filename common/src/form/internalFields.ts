import type {
  FormJson,
  InternalField,
  InternalFieldType,
} from '../entities/index.js';
import { isSpecialCategory } from './privacyTags.js';

const VALUE_PREFIX = 'customData.';
const FILE_PREFIX = 'customFiles.';

/** What reading a field takes; a stored row satisfies it too. */
export type InternalFieldDefinition = Pick<
  InternalField,
  'key' | 'label' | 'type' | 'options'
> & { privacyCategory: string | null };

/** The path of a field's value in a registration, as a table column reads it. */
export function internalFieldPath(
  field: Pick<InternalField, 'key' | 'type'>,
): string {
  return (field.type === 'FILE' ? FILE_PREFIX : VALUE_PREFIX) + field.key;
}

/** Whether a table column's path reads an internal field, known or not. */
export function isInternalFieldPath(path: string): boolean {
  return path.startsWith(VALUE_PREFIX) || path.startsWith(FILE_PREFIX);
}

/** The field a registration path reads, if there is one. */
export function internalFieldAt<T extends Pick<InternalField, 'key' | 'type'>>(
  fields: readonly T[],
  path: string,
): T | undefined {
  return isInternalFieldPath(path)
    ? fields.find((field) => internalFieldPath(field) === path)
    : undefined;
}

/** The fields holding special-category data, archived ones included. */
export function sensitiveInternalFields<
  T extends { privacyCategory: string | null },
>(fields: readonly T[]): T[] {
  return fields.filter((field) => isSpecialCategory(field.privacyCategory));
}

/** Whether a registration holds a value for the field. */
export function hasInternalValue(
  field: Pick<InternalField, 'key' | 'type'>,
  registration: {
    customData?: Record<string, unknown> | undefined;
    customFiles?: Record<string, string> | undefined;
  },
): boolean {
  const values =
    field.type === 'FILE' ? registration.customFiles : registration.customData;

  return values?.[field.key] != null;
}

const QUESTIONS: Record<
  InternalFieldType,
  (field: InternalFieldDefinition) => FormJson
> = {
  CHECKBOX: () => ({ type: 'boolean' }),
  TEXT: () => ({ type: 'comment' }),
  CHOICE: ({ options }) => ({
    type: 'dropdown',
    choices: (options ?? []).map(({ value, label }) => ({
      value,
      text: label,
    })),
  }),
  NUMBER: () => ({ type: 'text', inputType: 'number' }),
  DATE: () => ({ type: 'text', inputType: 'date' }),
  FILE: () => ({ type: 'file' }),
};

/**
 * The fields as a form, for the helpers that read one (privacy issues, field
 * lists). A one-way view: never stored, never shown to anyone.
 */
export function internalFieldsForm(
  fields: readonly InternalFieldDefinition[],
): FormJson {
  return {
    elements: fields.map((field) => ({
      ...QUESTIONS[field.type](field),
      name: field.key,
      title: field.label,
      ...(field.privacyCategory
        ? { privacyCategory: field.privacyCategory }
        : {}),
    })),
  };
}
