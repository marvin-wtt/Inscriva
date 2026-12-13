import type { Question } from 'survey-core';

const NUMERIC_DATE: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
};

const DATE_INPUT_FORMATS: Partial<Record<string, Intl.DateTimeFormatOptions>> =
  {
    date: NUMERIC_DATE,
    'datetime-local': { ...NUMERIC_DATE, hour: '2-digit', minute: '2-digit' },
  };

/**
 * A question's answer as a reader sees it. SurveyJS shows a date input's
 * value as stored (`2027-07-12`); its digits are local ones, so they are
 * formatted as UTC to keep them.
 */
export function displayValueOf(question: Question, locale: string): unknown {
  const options = DATE_INPUT_FORMATS[String(question.inputType)];
  const value: unknown = question.value;
  if (!options || typeof value !== 'string') {
    return question.displayValue;
  }

  const date = new Date(
    value.length === 10 ? `${value}T00:00:00Z` : `${value}Z`,
  );
  if (Number.isNaN(date.getTime())) {
    return question.displayValue;
  }

  return new Intl.DateTimeFormat(locale || undefined, {
    ...options,
    timeZone: 'UTC',
  }).format(date);
}
