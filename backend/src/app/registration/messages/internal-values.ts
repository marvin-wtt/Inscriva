import { SurveyModel } from 'survey-core';
// SurveyJS's own texts, such as yes and no, in the languages mails are in.
import '../registration.form.js';
import type { InternalField } from '#generated/prisma/client.js';
import {
  displayValueOf,
  internalFieldsForm,
  isSpecialCategory,
} from '@inscriva/common/form';
import { translate } from '@inscriva/common/utils';

export interface PrintedInternalValues {
  /** As a reader sees them: options by label, dates formatted. */
  printed: Record<string, unknown>;
  /** As stored, for conditions to compare. */
  stored: Record<string, unknown>;
}

/**
 * The internal fields a mail may print. Sensitive ones never are
 * (architecture/internal-fields.md, 6), nor files or values no field defines.
 */
export function printedInternalValues(
  fields: readonly InternalField[],
  customData: Record<string, unknown> | null,
  { language, locale }: { language: string; locale: string },
): PrintedInternalValues {
  const printable = fields
    .filter(
      ({ key, type, privacyCategory }) =>
        type !== 'FILE' &&
        !isSpecialCategory(privacyCategory) &&
        customData?.[key] != null,
    )
    .map((field) => ({
      ...field,
      // SurveyJS prints the stored value where a label lacks the language.
      options:
        field.options?.map(({ value, label }) => ({
          value,
          label: { default: translate(label, language) ?? value },
        })) ?? null,
    }));
  const stored = Object.fromEntries(
    printable.map(({ key }) => [key, customData?.[key]]),
  );

  const survey = new SurveyModel(internalFieldsForm(printable));
  survey.locale = language;
  survey.data = stored;

  return {
    stored,
    printed: Object.fromEntries(
      printable.map(({ key }) => {
        const question = survey.getQuestionByName(key);
        return [key, displayValueOf(question, locale)];
      }),
    ),
  };
}
