import { describe, expect, it } from 'vitest';
import { SurveyCreatorModel, editorLocalization } from 'survey-creator-core';
import '@inscriva/common/form';
import { surveyCreatorCustomLocaleConfig } from '@/components/event/settings/form/form-editor-translations';
import { attachProofWarning, proofWarningOf } from './proofWarning';

// The property's help, as `creatorSetup` registers it.
Object.assign(
  editorLocalization.getLocale('en').pehelp,
  surveyCreatorCustomLocaleConfig.en.pehelp,
);

function setup(elements: unknown[]) {
  const creator = new SurveyCreatorModel({});
  creator.JSON = { pages: [{ name: 'page1', elements }] };
  attachProofWarning(creator, (warning) => `warning:${warning}`);

  const select = (name: string) => {
    const question = creator.survey.getQuestionByName(name);
    creator.selectElement(question);
    return {
      question,
      editor: creator.propertyGrid.getQuestionByName('keepAsProof'),
    };
  };

  return { creator, select };
}

const question = (json: unknown, name: string) =>
  setup([json]).creator.survey.getQuestionByName(name);

describe('proofWarningOf', () => {
  it('warns only for kept questions', () => {
    expect(
      proofWarningOf(
        question(
          { type: 'comment', name: 'a', privacyCategory: 'health' },
          'a',
        ),
      ),
    ).toBeNull();
  });

  it('warns that only the wording of a sensitive question is kept', () => {
    expect(
      proofWarningOf(
        question(
          {
            type: 'comment',
            name: 'a',
            privacyCategory: 'health',
            keepAsProof: true,
          },
          'a',
        ),
      ),
    ).toBe('all');
  });

  it('warns about sensitive parts of a kept matrix', () => {
    expect(
      proofWarningOf(
        question(
          {
            type: 'matrixdynamic',
            name: 'm',
            keepAsProof: true,
            columns: [{ name: 'c', privacyCategory: 'religion' }],
          },
          'm',
        ),
      ),
    ).toBe('some');
  });

  it('does not warn about categories that are not special', () => {
    expect(
      proofWarningOf(
        question(
          {
            type: 'text',
            name: 'a',
            privacyCategory: 'identity',
            keepAsProof: true,
          },
          'a',
        ),
      ),
    ).toBeNull();
  });
});

describe('attachProofWarning', () => {
  it('shows the warning in place of the help while it applies', () => {
    const { creator, select } = setup([
      { type: 'comment', name: 'a', keepAsProof: true },
    ]);
    const { editor } = select('a');
    const help = surveyCreatorCustomLocaleConfig.en.pehelp.keepAsProof;
    const category = creator.propertyGrid.getQuestionByName('privacyCategory');

    expect(editor.description).toBe(help);

    category.value = 'health';
    expect(editor.description).toBe('warning:all');

    category.value = undefined;
    expect(editor.description).toBe(help);
  });
});
