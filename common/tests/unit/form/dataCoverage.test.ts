import { describe, expect, it } from 'vitest';
import { SurveyModel } from 'survey-core';
import { formDataCoverage as coverageOf } from '../../../src/form/index.js';

const formDataCoverage = (form: object) => coverageOf(new SurveyModel(form));

const text = (name: string, tag: string, extra: object = {}) => ({
  type: 'text',
  name,
  eventDataType: tag,
  ...extra,
});
const required = { isRequired: true };
const essentials = [
  text('first', 'first_name', required),
  text('last', 'last_name', required),
  text('mail', 'email', { inputType: 'email', ...required }),
];

const issuesOf = (form: object) =>
  formDataCoverage(form).questions.map(({ element, question, kind }) =>
    [question.name, element === question ? '' : element.name, kind]
      .filter(Boolean)
      .join(':'),
  );

describe('formDataCoverage', () => {
  it('finds nothing to warn about when the essentials are always required', () => {
    const coverage = formDataCoverage({ elements: essentials });

    expect(coverage.missing).toEqual([]);
    expect(coverage.questions).toEqual([]);
  });

  it('reports essentials no shown question collects', () => {
    const coverage = formDataCoverage({
      elements: [
        essentials[0],
        { ...essentials[2], visible: false },
        text('full', 'name', required),
      ],
    });

    expect(coverage.missing).toEqual(['last_name', 'email']);
    expect(
      issuesOf({ elements: [{ ...essentials[2], visible: false }] }),
    ).toEqual(['mail:hidden']);
  });

  it('marks the legacy name tag, which fills no column', () => {
    const coverage = formDataCoverage({
      elements: [text('full', 'name', required)],
    });

    expect(coverage.missing).toContain('first_name');
    expect(issuesOf({ elements: [text('full', 'name')] })).toEqual([
      'full:legacy',
    ]);
  });

  it.each([
    ['not required', text('mail', 'email')],
    [
      'required only under a condition',
      text('mail', 'email', { requiredIf: '{a} = 1', ...required }),
    ],
    [
      'shown under a condition',
      text('mail', 'email', { visibleIf: '{a} = 1', ...required }),
    ],
  ])('notes an essential that may be left empty: %s', (_, mail) => {
    expect(
      issuesOf({ elements: [essentials[0], essentials[1], mail] }),
    ).toEqual(['mail:optional']);
  });

  it('notes every question of a split essential, as conditions are not evaluated', () => {
    const form = {
      pages: [
        { elements: essentials.slice(0, 2) },
        {
          visibleIf: '{age} < 18',
          elements: [text('parentMail', 'email', required)],
        },
        {
          elements: [
            {
              type: 'panel',
              name: 'adult',
              visibleIf: '{age} >= 18',
              elements: [text('ownMail', 'email', required)],
            },
          ],
        },
      ],
    };

    expect(formDataCoverage(form).missing).toEqual([]);
    expect(issuesOf(form)).toEqual(['parentMail:optional', 'ownMail:optional']);
  });

  it('counts a nested question only when its entries always exist', () => {
    const contacts = (panel: object) => ({
      elements: [
        ...essentials.slice(0, 2),
        {
          type: 'paneldynamic',
          name: 'contacts',
          ...panel,
          templateElements: [text('mail', 'email', required)],
        },
      ],
    });

    expect(issuesOf(contacts({}))).toEqual(['mail:optional']);
    expect(issuesOf(contacts({ minPanelCount: 1 }))).toEqual([]);
  });

  it('reads matrix columns, attached to their matrix', () => {
    const form = {
      elements: [
        ...essentials.slice(0, 2),
        {
          type: 'matrixdynamic',
          name: 'guardians',
          columns: [{ name: 'mail', cellType: 'text', eventDataType: 'email' }],
        },
      ],
    };

    expect(issuesOf(form)).toEqual(['guardians:mail:optional']);
  });

  it('notes a single-value tag after an always answered one, but not a multi-value one', () => {
    const form = {
      elements: [
        ...essentials,
        text('mail2', 'email', required),
        text('birth', 'date_of_birth', required),
        text('birth2', 'date_of_birth', required),
      ],
    };

    expect(issuesOf(form)).toEqual(['birth2:duplicate']);
  });

  it('lets a later question fill a tag an earlier one may leave empty', () => {
    const form = {
      elements: [
        ...essentials,
        text('birth', 'date_of_birth', { visibleIf: '{a} = 1', ...required }),
        text('birth2', 'date_of_birth', required),
      ],
    };

    expect(issuesOf(form)).toEqual([]);
  });

  it('notes tags the platform does not know', () => {
    expect(
      issuesOf({ elements: [...essentials, text('x', 'shoe_size')] }),
    ).toEqual(['x:unknown']);
  });

  it('lists supplementary data no question collects, any tag of a group counting', () => {
    const coverage = formDataCoverage({
      elements: [
        ...essentials,
        text('city', 'city'),
        text('role', 'role', { visible: false }),
      ],
      calculatedValues: [
        { name: 'born', expression: '{x}', eventDataType: 'date_of_birth' },
      ],
    });

    expect(coverage.uncollected).toEqual(['gender', 'role', 'phone']);
  });

  it('names the setting that keeps the data from being collected', () => {
    const causeOf = (form: object) =>
      formDataCoverage(form).questions.map(
        ({ cause }) =>
          `${cause.element.getPropertyValue('name')}.${cause.property}`,
      );
    const mail = (extra: object) => text('mail', 'email', extra);
    const names = essentials.slice(0, 2);

    expect(causeOf({ elements: [...names, mail({})] })).toEqual([
      'mail.isRequired',
    ]);
    expect(
      causeOf({
        elements: [...names, mail({ ...required, requiredIf: '{a}' })],
      }),
    ).toEqual(['mail.requiredIf']);
    expect(
      causeOf({
        elements: [
          ...names,
          {
            type: 'panel',
            name: 'adult',
            visibleIf: '{age} >= 18',
            elements: [mail(required)],
          },
        ],
      }),
    ).toEqual(['adult.visibleIf']);
    expect(
      causeOf({
        elements: [
          ...names,
          {
            type: 'paneldynamic',
            name: 'contacts',
            templateElements: [mail(required)],
          },
        ],
      }),
    ).toEqual(['contacts.minPanelCount']);
    expect(
      causeOf({
        elements: [
          ...names,
          {
            type: 'panel',
            name: 'old',
            visible: false,
            elements: [mail(required)],
          },
        ],
      }),
    ).toEqual(['old.visible']);
    expect(
      causeOf({ elements: [...essentials, text('x', 'shoe_size')] }),
    ).toEqual(['x.eventDataType']);
  });

  describe('language skills', () => {
    const multilingual = { countries: ['de', 'fr'] };
    const languageSkills = (languages: string[], extra: object = {}) => ({
      type: 'language_skills',
      name: 'languages',
      languages,
      ...extra,
    });
    const coverageIn = (
      elements: object[],
      context: { countries?: string[] } = multilingual,
    ) => coverageOf(new SurveyModel({ elements }), context);

    it('is not asked for where the groups speak one language', () => {
      expect(
        coverageIn(essentials, { countries: ['de'] }).uncollected,
      ).not.toContain('language_skills');
      expect(coverageIn(essentials, {}).uncollected).not.toContain(
        'language_skills',
      );
    });

    it('is asked for where the groups speak several', () => {
      expect(coverageIn(essentials).uncollected).toContain('language_skills');
      expect(
        coverageIn([...essentials, languageSkills(['de', 'fr'])]).uncollected,
      ).not.toContain('language_skills');
    });

    it("lists the groups' languages no question asks", () => {
      const coverage = coverageIn([
        ...essentials,
        languageSkills(['de', 'en']),
      ]);

      expect(coverage.unaskedLanguages).toEqual(['fr']);
    });

    it('lists no language without a shown question', () => {
      expect(coverageIn(essentials).unaskedLanguages).toEqual([]);
      expect(
        coverageIn([...essentials, languageSkills(['de'], { visible: false })])
          .unaskedLanguages,
      ).toEqual([]);
    });
  });
});
