import { SurveyModel } from 'survey-core';
import { eventDataTypeOf, extractEventData } from '@inscriva/common/form';
import type { RoommatePreference } from '@inscriva/common/entities';

const TAG = 'roommate_wish';

/**
 * Where a person's form answers stand against the wishes saved for them:
 * `open` without any, `changed` when the answers differ from those the saved
 * wishes were made from, `reviewed` otherwise.
 */
export type AnswerReview = 'open' | 'changed' | 'reviewed';

/**
 * Reads the answers of the questions tagged `roommate_wish` from a
 * registration's data; null for a form without such a question. One survey
 * serves every registration.
 */
export function createWishAnswerReader(
  form: object | null | undefined,
): ((data: Record<string, unknown>) => string[]) | null {
  if (!form) {
    return null;
  }
  const survey = new SurveyModel(form);
  const tagged = survey
    .getAllQuestions(false, undefined, true)
    .some((question) => eventDataTypeOf(question) === TAG);
  if (!tagged) {
    return null;
  }

  return (data) => {
    survey.data = data;
    return (extractEventData(survey)[TAG] ?? [])
      .filter((value): value is string => typeof value === 'string')
      .map((value) => value.trim())
      .filter((value) => value.length > 0);
  };
}

/** SHA-256 of the answers, hex; null for none. */
export async function answersFingerprint(
  answers: readonly string[],
): Promise<string | null> {
  if (answers.length === 0) {
    return null;
  }
  const bytes = new TextEncoder().encode(JSON.stringify(answers));
  const hash = await crypto.subtle.digest('SHA-256', bytes);

  return [...new Uint8Array(hash)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * The review state of a person with answers, from the rows they made.
 * `fingerprint` is undefined while still being computed.
 */
export function answerReview(
  rows: readonly RoommatePreference[],
  fingerprint: string | null | undefined,
): AnswerReview {
  if (rows.length === 0) {
    return 'open';
  }
  if (fingerprint === undefined) {
    return 'reviewed';
  }

  return rows.every((row) => row.answersFingerprint === fingerprint)
    ? 'reviewed'
    : 'changed';
}

function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * The people an answer seems to name: by full name, or by first name as a
 * whole word. A first name several people share suggests all of them.
 */
export function suggestFromAnswers<T extends { id: string; name: string }>(
  answers: readonly string[],
  people: readonly T[],
): T[] {
  const text = fold(answers.join('\n'));
  const words = new Set(text.split(/[^\p{L}\p{N}'-]+/u));

  return people.filter((person) => {
    const name = fold(person.name).trim();
    const first = name.split(/\s+/)[0];
    return (!!name && text.includes(name)) || (!!first && words.has(first));
  });
}
