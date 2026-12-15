import { describe, expect, it } from 'vitest';
import '@inscriva/common/form';
import { asksHealthQuestions, createHealthAnswerReader } from './healthAnswers';

const form = {
  elements: [
    { type: 'text', name: 'name' },
    {
      type: 'boolean',
      name: 'hasAllergies',
      title: 'Any allergies?',
      privacyCategory: 'allergies',
    },
    {
      type: 'comment',
      name: 'meds',
      title: 'Medication',
      privacyCategory: 'health',
    },
    {
      type: 'radiogroup',
      name: 'diet',
      title: 'Diet',
      privacyCategory: 'dietary',
      choices: [{ value: 'veg', text: 'Vegetarian' }],
    },
    { type: 'text', name: 'faith', privacyCategory: 'religion' },
    {
      type: 'paneldynamic',
      name: 'kids',
      templateElements: [
        {
          type: 'text',
          name: 'kidMeds',
          title: 'Child medication',
          privacyCategory: 'health',
        },
      ],
    },
  ],
};

describe('createHealthAnswerReader', () => {
  const read = createHealthAnswerReader(form, 'en');

  it('shows health, allergy and diet answers as worded by the form', () => {
    expect(
      read?.({
        name: 'Tom',
        hasAllergies: true,
        meds: 'Inhaler',
        diet: 'veg',
        faith: 'none',
      }),
    ).toEqual([
      { key: 'hasAllergies', question: 'Any allergies?', answer: 'Yes' },
      { key: 'meds', question: 'Medication', answer: 'Inhaler' },
      { key: 'diet', question: 'Diet', answer: 'Vegetarian' },
    ]);
  });

  it('leaves out unanswered questions and a plain "no"', () => {
    expect(read?.({ name: 'Ann', hasAllergies: false, meds: '  ' })).toEqual(
      [],
    );
  });

  it('reads answers given in panel entries', () => {
    expect(read?.({ kids: [{ kidMeds: 'Insulin' }] })).toEqual([
      { key: 'kidMeds', question: 'Child medication', answer: 'Insulin' },
    ]);
  });

  it('is null for a form without such questions', () => {
    expect(asksHealthQuestions(form)).toBe(true);
    expect(
      asksHealthQuestions({
        elements: [{ type: 'text', name: 'a', privacyCategory: 'religion' }],
      }),
    ).toBe(false);
    expect(
      createHealthAnswerReader(
        { elements: [{ type: 'text', name: 'a' }] },
        'en',
      ),
    ).toBeNull();
  });
});
