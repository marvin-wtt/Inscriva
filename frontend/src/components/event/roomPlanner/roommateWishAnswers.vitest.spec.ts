import { describe, expect, it } from 'vitest';
import type { RoommatePreference } from '@inscriva/common/entities';
import {
  answerReview,
  answersFingerprint,
  createWishAnswerReader,
  suggestFromAnswers,
} from './roommateWishAnswers';

const form = {
  pages: [
    {
      elements: [
        { type: 'text', name: 'first_name', eventDataType: 'first_name' },
        { type: 'comment', name: 'wish', eventDataType: 'roommate_wish' },
        {
          type: 'paneldynamic',
          name: 'friends',
          templateElements: [
            { type: 'text', name: 'name', eventDataType: 'roommate_wish' },
          ],
        },
      ],
    },
  ],
};

const row = (fingerprint: string | null): RoommatePreference => ({
  id: 'r',
  fromRegistrationId: 'a',
  toRegistrationId: 'b',
  answersFingerprint: fingerprint,
});

describe('createWishAnswerReader', () => {
  it('reads every tagged answer, also from dynamic panels', () => {
    const read = createWishAnswerReader(form)!;

    expect(
      read({
        first_name: 'Anna',
        wish: '  Lena, quiet room ',
        friends: [{ name: 'Mia' }, { name: '' }],
      }),
    ).toEqual(['Lena, quiet room', 'Mia']);
  });

  it('serves one registration after another without mixing them up', () => {
    const read = createWishAnswerReader(form)!;

    read({ wish: 'Lena' });
    expect(read({ first_name: 'Ben' })).toEqual([]);
  });

  it('is null for a form without the tag', () => {
    expect(
      createWishAnswerReader({
        pages: [{ elements: [{ type: 'text', name: 'wish' }] }],
      }),
    ).toBeNull();
  });
});

describe('answerReview', () => {
  it('tells open, reviewed and changed answers apart', async () => {
    const lena = await answersFingerprint(['Lena']);
    const lenaAndMia = await answersFingerprint(['Lena', 'Mia']);

    expect(answerReview([], lena)).toBe('open');
    expect(answerReview([row(lena)], lena)).toBe('reviewed');
    expect(answerReview([row(lena)], lenaAndMia)).toBe('changed');
  });

  it('treats wishes saved before the answers existed as changed', async () => {
    expect(answerReview([row(null)], await answersFingerprint(['Lena']))).toBe(
      'changed',
    );
  });
});

describe('suggestFromAnswers', () => {
  const people = [
    { id: 'lena-m', name: 'Lena Müller' },
    { id: 'lena-s', name: 'Lena Schmidt' },
    { id: 'zoe', name: 'Zoë Brown' },
    { id: 'ann', name: 'Ann Lee' },
  ];
  const ids = (answers: string[]) =>
    suggestFromAnswers(answers, people).map((p) => p.id);

  it('matches full names regardless of case and accents', () => {
    expect(ids(['with lena muller please'])).toContain('lena-m');
    expect(ids(['ZOE BROWN'])).toEqual(['zoe']);
  });

  it('suggests everyone sharing a named first name', () => {
    expect(ids(['Lena'])).toEqual(['lena-m', 'lena-s']);
  });

  it('matches first names only as whole words', () => {
    expect(ids(['Annika and Joanna'])).toEqual([]);
  });
});
