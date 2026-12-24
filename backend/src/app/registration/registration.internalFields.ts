import httpStatus from 'http-status';
import { z, type ZodType } from 'zod';
import ApiError from '#core/router/ApiError';
import { DateSchema } from '#core/validation/helper';
import {
  sensitiveInternalFields,
  type InternalFieldDefinition,
} from '@inscriva/common/form';
import type {
  InternalFieldType,
  RegistrationUpdateData,
} from '@inscriva/common/entities';

export type InternalFieldValueRules = InternalFieldDefinition & {
  archivedAt: Date | null;
};

type InternalFieldChanges = Pick<
  RegistrationUpdateData,
  'customData' | 'customFiles'
>;

/** Empty is always no value, so it can be counted and tested in one way. */
const cleared = z.null();

/** What a field of each type takes; a file is a slot, never a value. */
const VALUE_SCHEMAS: Record<
  InternalFieldType,
  (field: InternalFieldDefinition) => ZodType
> = {
  CHECKBOX: () => z.boolean().transform((checked) => checked || null),
  TEXT: () =>
    z
      .string()
      .max(10_000)
      .transform((text) => (text.trim() === '' ? null : text)),
  CHOICE: ({ options }) => z.enum((options ?? []).map(({ value }) => value)),
  NUMBER: () => z.number(),
  DATE: () => DateSchema,
  FILE: () => z.never(),
};

export interface ValidatedInternalValues extends InternalFieldChanges {
  /** Whether they enter anything sensitive, as opposed to clearing it. */
  sensitive: boolean;
}

/**
 * Checks the submitted values against the event's fields. Only those: an old
 * value that no longer fits never blocks an edit elsewhere.
 */
export function validateInternalValues(
  fields: readonly InternalFieldValueRules[],
  { customData, customFiles }: InternalFieldChanges,
): ValidatedInternalValues {
  const byKey = new Map(fields.map((field) => [field.key, field]));
  const editable = (key: string, file: boolean) => {
    const field = byKey.get(key);
    if (!field || (field.type === 'FILE') !== file) {
      throw invalid(key, 'the event has no such internal field');
    }
    if (field.archivedAt) {
      throw invalid(key, 'the internal field is archived');
    }

    return field;
  };

  const values = customData && {
    ...Object.fromEntries(
      Object.entries(customData).map(([key, value]) => {
        const field = editable(key, false);
        const result = z
          .union([cleared, VALUE_SCHEMAS[field.type](field)])
          .safeParse(value);
        if (!result.success) {
          throw invalid(key, 'the value does not fit the type of the field');
        }

        return [key, result.data];
      }),
    ),
  };
  for (const key of Object.keys(customFiles ?? {})) {
    editable(key, true);
  }

  return {
    customData: values,
    customFiles,
    sensitive: sensitiveInternalFields(fields).some(
      ({ key }) => values?.[key] != null || customFiles?.[key] != null,
    ),
  };
}

function invalid(key: string, reason: string): ApiError {
  return new ApiError(httpStatus.BAD_REQUEST, `"${key}": ${reason}.`);
}

/** The stored values without those of `fields`; null when it had none. */
export function withoutInternalValues(
  customData: Record<string, unknown> | null,
  fields: readonly { key: string }[],
): Record<string, unknown> | null {
  const drop = new Set(fields.map(({ key }) => key));
  const entries = Object.entries(customData ?? {});
  const kept = entries.filter(([key]) => !drop.has(key));

  return kept.length < entries.length ? Object.fromEntries(kept) : null;
}
