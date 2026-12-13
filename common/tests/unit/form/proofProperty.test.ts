import { describe, expect, it } from 'vitest';
import { SurveyModel } from 'survey-core';
import { isConsent, isKeptAsProof } from '../../../src/form/index.js';

const consent = (json: object = {}) =>
  new SurveyModel({
    elements: [
      { type: 'boolean', name: 'photos', privacyConsent: true, ...json },
    ],
  }).getQuestionByName('photos');

describe('keepAsProof', () => {
  it('keeps every consent, ticked or not', () => {
    expect(isKeptAsProof(consent())).toBe(true);
    expect(consent().getPropertyValue('keepAsProof')).toBeFalsy();
  });

  it('ends the consent when unticked in the editor', () => {
    const question = consent({ keepAsProof: true });

    question.keepAsProof = false;

    expect(isConsent(question)).toBe(false);
    expect(isKeptAsProof(question)).toBe(false);
  });

  it('keeps a consent loaded with the setting off', () => {
    expect(isConsent(consent({ keepAsProof: false }))).toBe(true);
  });
});
