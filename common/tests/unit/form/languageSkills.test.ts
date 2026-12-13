import { describe, expect, it } from 'vitest';
import { type QuestionMatrixDropdownModel, SurveyModel } from 'survey-core';
import {
  extractEventData,
  extractEventDataTypes,
} from '../../../src/form/index.js';

const form = (question: Record<string, unknown> = {}) =>
  new SurveyModel({
    elements: [{ type: 'language_skills', name: 'languages', ...question }],
  });

const rows = (model: SurveyModel): string[] => {
  const question = model.getQuestionByName('languages') as unknown as {
    contentQuestion: QuestionMatrixDropdownModel;
  };

  return question.contentQuestion.rows.map((row) => String(row.value));
};

describe('language skills question', () => {
  it('should ask its languages, in order', () => {
    const model = form({ languages: ['fr', 'de', 'en'] });

    expect(rows(model)).toEqual(['fr', 'de', 'en']);
  });

  it('should skip unknown and repeated languages', () => {
    const model = form({ languages: ['de', 'xx', 'de'] });

    expect(rows(model)).toEqual(['de']);
  });

  it('should follow changes to its languages', () => {
    const model = form({ languages: ['de', 'fr'] });

    model.getQuestionByName('languages').setPropertyValue('languages', ['pl']);

    expect(rows(model)).toEqual(['pl']);
  });

  it('should hide without languages, so a required one cannot block the form', () => {
    const model = form({ isRequired: true });
    const question = model.getQuestionByName('languages');

    expect(question.isVisible).toBe(false);
    expect(model.validate()).toBe(true);

    question.setPropertyValue('languages', ['de']);
    expect(question.isVisible).toBe(true);
    expect(model.validate()).toBe(false);
  });

  it('should stay hidden by its own visibility with languages', () => {
    const model = form({ languages: ['de'], visible: false });

    expect(model.getQuestionByName('languages').isVisible).toBe(false);
  });

  it('should keep its languages in the saved form', () => {
    const json = form({ languages: ['de', 'fr'] }).toJSON() as {
      pages: { elements: { languages?: string[] }[] }[];
    };

    expect(json.pages[0]?.elements[0]?.languages).toEqual(['de', 'fr']);
  });

  it('should require a level for every language when asked to', () => {
    const model = form({ languages: ['de', 'fr'], eachRowRequired: true });
    model.data = { languages: { de: 'native' } };

    expect(model.getQuestionByName('languages').validate()).toBe(false);

    model.data = { languages: { de: 'native', fr: 'basic' } };
    expect(model.getQuestionByName('languages').validate()).toBe(true);
  });

  it('should keep the answer flat while asking with a dropdown each', () => {
    const model = form({ languages: ['de', 'fr'] });
    const question = model.getQuestionByName('languages') as unknown as {
      contentQuestion: QuestionMatrixDropdownModel;
    };

    model.data = { languages: { de: 'native', fr: 'basic' } };
    expect(question.contentQuestion.value).toEqual({
      de: { level: 'native' },
      fr: { level: 'basic' },
    });

    const french = question.contentQuestion.visibleRows[1];
    if (french) {
      french.getQuestionByName('level').value = 'good';
    }
    expect(model.data.languages).toEqual({ de: 'native', fr: 'good' });
  });

  it('should carry its data tag without being tagged', () => {
    const model = form();
    model.data = { languages: { de: 'native', fr: 'basic' } };

    expect(extractEventDataTypes(model.toJSON())).toContain('language_skills');
    expect(extractEventData(model).language_skills).toEqual([
      { de: 'native', fr: 'basic' },
    ]);
  });
});
