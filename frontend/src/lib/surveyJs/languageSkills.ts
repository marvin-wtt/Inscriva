import type { SurveyCreatorModel } from 'survey-creator-core';
import {
  askedLanguagesOf,
  LANGUAGE_SKILLS_TYPE,
  LANGUAGES_PROPERTY,
} from '@inscriva/common/form';
import { groupLanguages } from '@inscriva/common/utils';

/**
 * Fills a language skills question added in the editor with the languages of
 * the event's groups. Stored in the form from then on, like the preset's, so
 * the author can change them and a group added later changes nothing.
 */
export function prefillLanguageSkills(
  creator: SurveyCreatorModel,
  countries: readonly string[],
): void {
  creator.onQuestionAdded.add((_, { question }) => {
    if (
      question.getType() === LANGUAGE_SKILLS_TYPE &&
      askedLanguagesOf(question).length === 0
    ) {
      question.setPropertyValue(LANGUAGES_PROPERTY, groupLanguages(countries));
    }
  });
}
