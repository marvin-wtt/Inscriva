import { describe, expect, it } from 'vitest';
import { SurveyModel } from 'survey-core';
import {
  fileSlotPath,
  formFileSlots,
  linkedFileSlots,
  prepareEventSurvey,
  proofRecords,
  proofShownTexts,
} from '../../../src/form/index.js';
import { fakeEventData } from '../../util/faker.js';

describe('fileSlotPath', () => {
  it('links the slot route, root-relative', () => {
    expect(fileSlotPath('event-1', 'rules')).toBe(
      '/api/v1/events/event-1/files/slots/rules/',
    );
  });

  it('carries locale and group', () => {
    expect(
      fileSlotPath('event-1', 'rules', { locale: 'de-DE', group: 'fr' }),
    ).toBe('/api/v1/events/event-1/files/slots/rules/?locale=de-DE&group=fr');
  });
});

describe('prepareEventSurvey file links', () => {
  const consent = {
    type: 'boolean',
    name: 'consent_rules',
    title: 'I accept the [rules]({_file.rules}).',
    privacyConsent: true,
  };

  it('writes the slot link into a consent text', () => {
    const model = new SurveyModel({ elements: [consent] });
    prepareEventSurvey(
      model,
      { ...fakeEventData({ countries: ['fr', 'de'] }), id: 'event-1' },
      { group: 'fr', locale: 'de-DE' },
    );
    model.data = { consent_rules: true };

    expect(proofRecords(model).consent_rules.title).toBe(
      'I accept the [rules](/api/v1/events/event-1/files/slots/rules/?locale=de-DE&group=fr).',
    );
  });
});

describe('file link locale', () => {
  it('names English, which SurveyJS keeps as an empty locale', () => {
    const model = new SurveyModel({
      elements: [
        { type: 'boolean', name: 'c', title: '{_file.toc}', keepAsProof: true },
      ],
    });
    prepareEventSurvey(
      model,
      { ...fakeEventData(), id: 'event-1' },
      { locale: 'en' },
    );

    expect(model.locale).toBe('');
    expect(proofRecords(model).c.title).toContain('/slots/toc/?locale=en');
  });
});

describe('file links in labels', () => {
  it.each([
    ['yes', { type: 'boolean', labelTrue: '[terms]({_file.toc})' }],
    [
      'comment box',
      {
        type: 'radiogroup',
        choices: [1],
        showCommentArea: true,
        commentText: '[terms]({_file.toc})',
      },
    ],
  ])('are found in a %s label', (_, element) => {
    const model = new SurveyModel({
      elements: [{ name: 'q', keepAsProof: true, ...element }],
    });
    prepareEventSurvey(model, { ...fakeEventData(), id: 'event-1' });

    expect(linkedFileSlots(proofShownTexts(model), 'event-1', ['toc'])).toEqual(
      ['toc'],
    );
  });
});

describe('formFileSlots', () => {
  it('finds a placeholder with spaces, which SurveyJS resolves too', () => {
    expect(formFileSlots({ title: '[terms]({ _file.toc })' })).toEqual(['toc']);
  });

  it('finds each slot the form links to once, in any text', () => {
    const form = {
      title: { de: 'Siehe {_file.rules}', en: 'See {_file.rules}' },
      elements: [{ type: 'html', html: '<a href="{_file.toc}">Terms</a>' }],
    };

    expect(formFileSlots(form)).toEqual(['rules', 'toc']);
  });

  it('ignores other placeholders', () => {
    expect(formFileSlots({ title: '{event.logo} {first_name}' })).toEqual([]);
  });
});

describe('linkedFileSlots', () => {
  it('tells a slot apart from one whose name it starts', () => {
    const text = `[rules](${fileSlotPath('event-1', 'rules2', { locale: 'de' })})`;

    expect(linkedFileSlots([text], 'event-1', ['rules', 'rules2'])).toEqual([
      'rules2',
    ]);
  });

  it("ignores another event's link", () => {
    const text = `[rules](${fileSlotPath('event-2', 'rules')})`;

    expect(linkedFileSlots([text], 'event-1', ['rules'])).toEqual([]);
  });
});
