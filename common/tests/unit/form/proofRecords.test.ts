import { describe, expect, it } from 'vitest';
import { SurveyModel } from 'survey-core';
import {
  proofRecords,
  proofShownTexts,
  withoutSensitiveProof,
} from '../../../src/form/index.js';
import type { ProofRecords } from '../../../src/entities/index.js';

function recordsOf(json: object, data: Record<string, unknown>, locale = '') {
  const survey = new SurveyModel(json);
  survey.locale = locale;
  survey.data = data;
  return proofRecords(survey);
}

const answersOf = (records: ProofRecords) =>
  Object.fromEntries(
    Object.entries(records).map(([path, record]) => [path, record.answer]),
  );

/** Every string a record set holds, for leak checks. */
const allText = (records: ProofRecords) => JSON.stringify(records);

describe('proofRecords', () => {
  it('keeps marked questions and consents, answered or not', () => {
    const records = recordsOf(
      {
        elements: [
          { type: 'text', name: 'plain' },
          { type: 'text', name: 'kept', keepAsProof: true },
          { type: 'boolean', name: 'consent', privacyConsent: true },
          { type: 'boolean', name: 'unanswered', keepAsProof: true },
        ],
      },
      { plain: 'x', kept: 'y', consent: false },
    );

    expect(answersOf(records)).toEqual({
      kept: [{ value: 'y' }],
      consent: [{ value: 'No' }],
      unanswered: [],
    });
  });

  it('skips questions the person could not see', () => {
    const records = recordsOf(
      {
        elements: [
          { type: 'text', name: 'a' },
          {
            type: 'panel',
            name: 'p',
            visibleIf: '{a} = 1',
            elements: [{ type: 'text', name: 'inner', keepAsProof: true }],
          },
          {
            type: 'text',
            name: 'own',
            keepAsProof: true,
            visibleIf: '{a} = 1',
          },
        ],
      },
      { a: 2, inner: 'x', own: 'y' },
    );

    expect(records).toEqual({});
  });

  it('keeps the wording as shown, placeholders filled and Markdown unrendered', () => {
    const records = recordsOf(
      {
        pages: [
          {
            title: 'About {name}',
            elements: [
              { type: 'text', name: 'name' },
              {
                type: 'radiogroup',
                name: 'swim',
                keepAsProof: true,
                title: 'May **{name}** swim?',
                description: 'See the rules.',
                choices: [
                  { value: 'y', text: 'Yes, {name}' },
                  { value: 'n', text: 'No' },
                ],
              },
            ],
          },
        ],
      },
      { name: 'Ann', swim: 'y' },
    );

    expect(records.swim).toEqual({
      context: ['About Ann'],
      title: 'May **Ann** swim?',
      description: 'See the rules.',
      choices: ['Yes, Ann', 'No'],
      answer: [{ value: 'Yes, Ann' }],
    });
  });

  it('writes every answer as text', () => {
    const records = recordsOf(
      {
        elements: [
          { type: 'text', name: 'age', inputType: 'number', keepAsProof: true },
          { type: 'text', name: 'dob', inputType: 'date', keepAsProof: true },
          {
            type: 'checkbox',
            name: 'days',
            keepAsProof: true,
            choices: [
              { value: 1, text: 'Monday' },
              { value: 2, text: 'Tuesday' },
            ],
          },
          { type: 'rating', name: 'stars', keepAsProof: true },
          { type: 'file', name: 'doc', keepAsProof: true },
        ],
      },
      {
        age: 3.5,
        dob: '2020-01-02',
        days: [1, 2],
        stars: 4,
        doc: [{ name: 'form.pdf', type: 'application/pdf', content: 'x' }],
      },
      'de',
    );

    expect(answersOf(records)).toEqual({
      age: [{ value: '3.5' }],
      dob: [{ value: '02.01.2020' }],
      days: [{ value: 'Monday, Tuesday' }],
      stars: [{ value: '4' }],
      doc: [{ value: 'form.pdf' }],
    });
  });

  it('keeps comments and "Other" texts', () => {
    const records = recordsOf(
      {
        elements: [
          {
            type: 'radiogroup',
            name: 'swim',
            keepAsProof: true,
            choices: ['yes'],
            showCommentArea: true,
            commentText: 'Notes',
          },
          {
            type: 'checkbox',
            name: 'meals',
            keepAsProof: true,
            choices: ['veggie'],
            showOtherItem: true,
            otherText: 'Else',
          },
        ],
      },
      {
        swim: 'yes',
        'swim-Comment': 'only with an adult',
        meals: ['veggie', 'other'],
        'meals-Comment': 'halal',
      },
    );

    expect(answersOf(records)).toEqual({
      swim: [{ value: 'yes' }, { label: 'Notes', value: 'only with an adult' }],
      meals: [{ value: 'veggie, Else' }, { label: 'Else', value: 'halal' }],
    });
  });

  it('labels the parts of matrices, item lists and panels', () => {
    const records = recordsOf(
      {
        elements: [
          {
            type: 'matrix',
            name: 'allowed',
            keepAsProof: true,
            columns: [{ value: 'y', text: 'Yes' }],
            rows: [{ value: 'swim', text: 'Swimming' }],
          },
          {
            type: 'matrixdropdown',
            name: 'times',
            keepAsProof: true,
            columns: [
              {
                name: 'pickup',
                title: 'Pick-up',
                cellType: 'dropdown',
                choices: ['bus'],
                showOtherItem: true,
              },
            ],
            rows: [{ value: 'fri', text: 'Friday' }],
          },
          {
            type: 'matrixdynamic',
            name: 'contacts',
            keepAsProof: true,
            columns: [{ name: 'phone', title: 'Phone', cellType: 'text' }],
          },
          {
            type: 'multipletext',
            name: 'parent',
            keepAsProof: true,
            items: [{ name: 'name', title: 'Name' }],
          },
          {
            type: 'paneldynamic',
            name: 'kids',
            keepAsProof: true,
            templateElements: [{ type: 'text', name: 'n', title: 'Name' }],
          },
        ],
      },
      {
        allowed: { swim: 'y' },
        times: { fri: { pickup: 'other', 'pickup-Comment': 'by car' } },
        contacts: [{ phone: '1' }, { phone: '2' }],
        parent: { name: 'Bo' },
        kids: [{ n: 'Al' }],
      },
    );

    expect(answersOf(records)).toEqual({
      allowed: [{ label: 'Swimming', value: 'Yes' }],
      times: [
        {
          label: 'Friday > Pick-up',
          value: 'Other (describe)',
          path: 'times.fri.pickup',
        },
        {
          label: 'Friday > Pick-up > Other (describe)',
          value: 'by car',
          path: 'times.fri.pickup',
        },
      ],
      contacts: [
        { label: '#1 > Phone', value: '1', path: 'contacts.0.phone' },
        { label: '#2 > Phone', value: '2', path: 'contacts.1.phone' },
      ],
      parent: [{ label: 'Name', value: 'Bo', path: 'parent.name' }],
      kids: [{ label: '#1 > Name', value: 'Al', path: 'kids.0.n' }],
    });
  });

  it('keeps one record per dynamic panel entry, keyed by its path', () => {
    const records = recordsOf(
      {
        elements: [
          {
            type: 'paneldynamic',
            name: 'kids',
            templateTitle: 'Child {panel.n}',
            templateElements: [
              { type: 'text', name: 'n' },
              {
                type: 'boolean',
                name: 'swim',
                title: '{panel.n} may swim',
                keepAsProof: true,
              },
            ],
          },
        ],
      },
      { kids: [{ n: 'Al', swim: true }, { n: 'Bo' }] },
    );

    expect(records).toEqual({
      'kids.0.swim': {
        context: ['kids', 'Child Al'],
        title: 'Al may swim',
        answer: [{ value: 'Yes' }],
      },
      'kids.1.swim': {
        context: ['kids', 'Child Bo'],
        title: 'Bo may swim',
        answer: [],
      },
    });
  });

  it('never keeps a sensitive answer', () => {
    const records = recordsOf(
      {
        elements: [
          {
            type: 'comment',
            name: 'allergies',
            privacyCategory: 'allergies',
            keepAsProof: true,
            showCommentArea: true,
          },
          {
            type: 'paneldynamic',
            name: 'meds',
            privacyCategory: 'health',
            templateElements: [
              { type: 'text', name: 'drug', keepAsProof: true },
            ],
          },
          {
            type: 'matrixdropdown',
            name: 'care',
            keepAsProof: true,
            rows: ['day'],
            columns: [
              { name: 'note', cellType: 'text' },
              {
                name: 'diagnosis',
                cellType: 'dropdown',
                choices: ['x'],
                showOtherItem: true,
                privacyCategory: 'health',
              },
            ],
          },
          {
            type: 'paneldynamic',
            name: 'kids',
            keepAsProof: true,
            templateElements: [
              { type: 'text', name: 'religion', privacyCategory: 'religion' },
            ],
          },
        ],
      },
      {
        allergies: 'SECRET-1',
        'allergies-Comment': 'SECRET-2',
        meds: [{ drug: 'SECRET-3' }],
        care: {
          day: {
            note: 'fine',
            diagnosis: 'other',
            'diagnosis-Comment': 'SECRET-4',
          },
        },
        kids: [{ religion: 'SECRET-5' }],
      },
    );

    expect(allText(records)).not.toContain('SECRET');
    expect(records.allergies).toMatchObject({ sensitive: true });
    expect(records['meds.0.drug']).toMatchObject({ sensitive: true });
    expect(records.care.answer).toEqual([
      { label: 'day > note', value: 'fine', path: 'care.day.note' },
    ]);
  });
});

describe('withoutSensitiveProof', () => {
  const form = (category?: string) =>
    new SurveyModel({
      elements: [
        { type: 'text', name: 'a', privacyCategory: category },
        { type: 'text', name: 'b' },
      ],
    });
  const records: ProofRecords = {
    a: { context: [], title: 'A', answer: [{ value: 'x' }] },
    b: { context: [], title: 'B', answer: [{ value: 'y' }] },
  };

  it('drops the answers of questions tagged since', () => {
    expect(withoutSensitiveProof(records, form('health'))).toEqual({
      a: { context: [], title: 'A', sensitive: true },
      b: records.b,
    });
  });

  it('changes nothing without sensitive answers', () => {
    expect(withoutSensitiveProof(records, form())).toBeNull();
  });

  describe('in a container', () => {
    const survey = (category?: string) => {
      const model = new SurveyModel({
        elements: [
          {
            type: 'paneldynamic',
            name: 'kids',
            keepAsProof: true,
            templateElements: [
              { type: 'text', name: 'name' },
              { type: 'text', name: 'faith', privacyCategory: category },
            ],
          },
        ],
      });
      model.data = { kids: [{ name: 'Al', faith: 'x' }] };
      return model;
    };
    const kept = proofRecords(survey());

    it('drops only the lines of parts tagged since', () => {
      expect(withoutSensitiveProof(kept, survey('religion'))).toEqual({
        kids: {
          ...kept.kids,
          answer: [{ label: '#1 > name', value: 'Al', path: 'kids.0.name' }],
        },
      });
    });

    it('keeps the answers left out when the registration was made', () => {
      const records = proofRecords(survey('religion'));

      expect(withoutSensitiveProof(records, survey('religion'))).toBeNull();
    });
  });
});

describe('proofShownTexts', () => {
  const textsOf = (element: object, data: object = {}) => {
    const survey = new SurveyModel({
      elements: [{ name: 'q', keepAsProof: true, ...element }],
    });
    survey.data = data;
    return proofShownTexts(survey);
  };

  it.each([
    [
      'matrix rows',
      { type: 'matrix', columns: ['a'], rows: [{ value: 1, text: 'LINK' }] },
    ],
    [
      'multiple text items',
      { type: 'multipletext', items: [{ name: 'i', title: 'LINK' }] },
    ],
    [
      'dynamic panel questions',
      {
        type: 'paneldynamic',
        panelCount: 1,
        templateElements: [{ type: 'text', name: 'i', title: 'LINK' }],
      },
    ],
    [
      'matrix dropdown rows',
      {
        type: 'matrixdropdown',
        columns: [{ name: 'c', cellType: 'text' }],
        rows: [{ value: 1, text: 'LINK' }],
      },
    ],
    [
      'matrix dropdown columns',
      {
        type: 'matrixdropdown',
        columns: [{ name: 'c', cellType: 'text', title: 'LINK' }],
        rows: [1],
      },
    ],
    ['yes labels', { type: 'boolean', labelTrue: 'LINK' }],
    ['no labels', { type: 'boolean', labelFalse: 'LINK' }],
    [
      'comment box labels',
      {
        type: 'radiogroup',
        choices: [1],
        showCommentArea: true,
        commentText: 'LINK',
      },
    ],
  ])('has unanswered %s', (_, element) => {
    expect(textsOf(element)).toContain('LINK');
  });

  it('leaves out the label of a comment box that is not shown', () => {
    expect(
      textsOf({ type: 'radiogroup', choices: [1], commentText: 'LINK' }),
    ).not.toContain('LINK');
  });

  it('leaves out nested questions the person could not see', () => {
    const texts = textsOf({
      type: 'paneldynamic',
      panelCount: 1,
      templateElements: [
        { type: 'text', name: 'i', title: 'HIDDEN', visibleIf: '1 = 2' },
      ],
    });

    expect(texts).not.toContain('HIDDEN');
  });

  it('leaves out questions not kept as proof', () => {
    expect(textsOf({ type: 'text', title: 'X', keepAsProof: false })).toEqual(
      [],
    );
  });
});
