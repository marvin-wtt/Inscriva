import { describe, expect, it, vi } from 'vitest';
import { SurveyCreatorModel } from 'survey-creator-core';
import '@inscriva/common/form';
import { attachDataCoverage, type FormCheckPick } from './dataCoverage';
import { addQuestionMessages } from './questionMessages';

const name = [
  {
    type: 'text',
    name: 'first',
    eventDataType: 'first_name',
    isRequired: true,
  },
  { type: 'text', name: 'last', eventDataType: 'last_name', isRequired: true },
];

function setup(
  elements: unknown[],
  {
    restricted = false,
    pick,
  }: { restricted?: boolean; pick?: FormCheckPick } = {},
) {
  const creator = new SurveyCreatorModel({});
  creator.JSON = { pages: [{ name: 'page1', elements }] };
  const openProperty = vi.fn();
  const coverage = attachDataCoverage(creator, {
    message: ({ kind, tag }) => `${kind}:${tag}`,
    fix: (fix) => `fix:${fix}`,
    label: (warnings) => `${warnings}`,
    restricted,
    openProperty,
    questionTitle: (tag) => ({ en: tag }),
    open: () => Promise.resolve(pick),
  });

  const panelOf = (question: string) => {
    const panel = {
      question: creator.survey.getQuestionByName(question),
      messageText: '',
      actionText: '',
      onClick: () => undefined,
    };
    creator.onCreateCustomMessagePanel.fire(creator, panel);
    return panel;
  };
  const marked = (question: string) =>
    !!creator.survey
      .getQuestionByName(question)
      .getPropertyValue('isMessagePanelVisible');

  return { creator, coverage, openProperty, panelOf, marked };
}

describe('attachDataCoverage', () => {
  it('notes an optional email and clears the note once it is made required', () => {
    const { creator, panelOf, marked } = setup([
      ...name,
      { type: 'text', name: 'mail', eventDataType: 'email' },
    ]);
    const panel = panelOf('mail');

    expect(panel).toMatchObject({
      messageText: 'optional:email',
      actionText: 'fix:require',
    });

    panel.onClick();

    expect(creator.survey.getQuestionByName('mail').isRequired).toBe(true);
    expect(marked('mail')).toBe(false);
  });

  it('opens the condition that leaves the email empty, on its panel', () => {
    const { creator, openProperty, panelOf } = setup([
      ...name,
      {
        type: 'panel',
        name: 'adult',
        visibleIf: '{age} >= 18',
        elements: [
          {
            type: 'text',
            name: 'mail',
            eventDataType: 'email',
            isRequired: true,
          },
        ],
      },
    ]);
    const panel = panelOf('mail');

    expect(panel.actionText).toBe('fix:condition');
    panel.onClick();

    expect(openProperty).toHaveBeenCalledWith(
      creator.survey.getPanelByName('adult'),
      'visibleIf',
    );
  });

  it('does not remove an unknown tag while tags are locked', () => {
    const shoe = { type: 'text', name: 'shoe', eventDataType: 'shoe_size' };

    expect(setup([shoe]).panelOf('shoe').actionText).toBe('fix:untag');
    expect(setup([shoe], { restricted: true }).panelOf('shoe').actionText).toBe(
      '',
    );
  });

  it('adds a missing email as a required, tagged question after the last name', async () => {
    const { creator } = setup([...name, { type: 'text', name: 'other' }], {
      pick: { kind: 'add', tag: 'email' },
    });

    creator.toolbar.getActionById('form-check').action?.();
    await vi.waitFor(() =>
      expect(creator.survey.getQuestionByName('email')).toBeTruthy(),
    );

    const added = creator.survey.getQuestionByName('email');
    expect(creator.survey.pages[0]?.elements.map((e) => e.name)).toEqual([
      'first',
      'last',
      'email',
      'other',
    ]);
    expect(added.toJSON()).toMatchObject({
      isRequired: true,
      eventDataType: 'email',
      inputType: 'email',
    });
    expect(creator.toolbar.getActionById('form-check').title).toBe('0');
  });

  it('shows the toolbar action on the designer while there is something to list', () => {
    const { creator } = setup([...name]);
    const action = creator.toolbar.getActionById('form-check');

    expect(action.visible).toBe(true);
    expect(action.title).toBe('1');
  });
});

describe('addQuestionMessages', () => {
  it('shows the message of the check added first, and the other once it clears', () => {
    const creator = new SurveyCreatorModel({});
    creator.JSON = { elements: [{ type: 'text', name: 'q' }] };
    const first = addQuestionMessages(creator, 'first');
    const second = addQuestionMessages(creator, 'second');
    const question = creator.survey.getQuestionByName('q');
    const text = () => {
      const panel = {
        question,
        messageText: '',
        actionText: '',
        onClick: () => undefined,
      };
      creator.onCreateCustomMessagePanel.fire(creator, panel);
      return panel.messageText;
    };

    second(question, () => ({ text: 'second' }));
    first(question, () => ({ text: 'first' }));
    expect(text()).toBe('first');

    first(question, null);
    expect(text()).toBe('second');

    second(question, null);
    expect(question.getPropertyValue('isMessagePanelVisible')).toBe(false);
  });
});
