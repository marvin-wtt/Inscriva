import { SurveyModel, type Question } from 'survey-core';
import { extractPrivacyTags, privacyCategoryOf } from '@inscriva/common/form';

// What the team needs to know on site; religion is special, but not this.
const SUMMARY_CATEGORIES: readonly string[] = [
  'health',
  'disability_support',
  'allergies',
  'dietary',
];

export interface HealthAnswer {
  /** The question's name, the same for every registration. */
  key: string;
  question: string;
  answer: string;
}

/** Whether the form asks anything the summary shows, read off its tags. */
export function asksHealthQuestions(form: unknown): boolean {
  return extractPrivacyTags(form).tagged.some(({ category }) =>
    SUMMARY_CATEGORIES.includes(category),
  );
}

function isSummarized(question: Question): boolean {
  return SUMMARY_CATEGORIES.includes(privacyCategoryOf(question) ?? '');
}

// A "no" to "Any allergies?" says nothing to act on.
function isWorthShowing(question: Question): boolean {
  if (question.isEmpty()) {
    return false;
  }
  return !(question.getType() === 'boolean' && question.value === false);
}

/**
 * Reads the answers to health, allergy and diet questions from a
 * registration's data, as the form words them; null for a form without such
 * questions. One survey serves every registration.
 */
export function createHealthAnswerReader(
  form: object | null | undefined,
  locale: string,
): ((data: Record<string, unknown>) => HealthAnswer[]) | null {
  if (!form) {
    return null;
  }
  const survey = new SurveyModel(form);
  survey.locale = locale;
  if (!survey.getAllQuestions(false, undefined, true).some(isSummarized)) {
    return null;
  }

  return (data) => {
    survey.data = data;
    return survey
      .getAllQuestions(false, undefined, true)
      .filter((question) => isSummarized(question) && isWorthShowing(question))
      .map((question) => ({
        key: question.name,
        question: question.processedTitle || question.name,
        answer: String(question.displayValue ?? '').trim(),
      }))
      .filter(({ answer }) => answer.length > 0);
  };
}
