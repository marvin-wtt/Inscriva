import type { SurveyCreatorModel } from 'survey-creator-core';
import type { Question } from 'survey-core';
import {
  isKeptAsProof,
  isSensitiveQuestion,
  KEEP_AS_PROOF_PROPERTY,
  taggedSpecialCategories,
} from '@inscriva/common/form';

/** `all`: only the wording is kept; `some`: sensitive parts lose their answer. */
export type ProofWarning = 'all' | 'some';

export function proofWarningOf(question: Question): ProofWarning | null {
  if (!isKeptAsProof(question)) {
    return null;
  }
  if (isSensitiveQuestion(question)) {
    return 'all';
  }
  // Tagged columns or panel questions; `toJSON` leaves out the own type.
  const json: unknown = { ...question.toJSON(), type: question.getType() };
  return taggedSpecialCategories({ elements: [json] }).length > 0
    ? 'some'
    : null;
}

export const PROOF_WARNING_CLASS = 'proof-warning';

/**
 * Warns under the "Keep as proof" switch when a sensitive answer would not be
 * kept. Follows every change in the property grid, the tag among them. The
 * property's help (`pehelp`) is its description too: it gives way to the
 * warning, and comes back behind the help button once none applies.
 */
export function attachProofWarning(
  creator: SurveyCreatorModel,
  text: (warning: ProofWarning) => string,
): void {
  creator.onSurveyInstanceCreated.add((_, options) => {
    const element = options.element as Question | undefined;
    const editor = options.survey.getQuestionByName(KEEP_AS_PROOF_PROPERTY);
    if (options.area !== 'property-grid' || !element || !editor) {
      return;
    }

    const help = editor.description;
    const helpLocation = editor.descriptionLocation;
    let warned = false;
    editor.onUpdateCssClassesCallback = (css: Record<string, string>) => {
      if (warned) {
        css.description = `${css.description ?? ''} ${PROOF_WARNING_CLASS}`;
      }
    };

    const update = () => {
      const warning = proofWarningOf(element);
      warned = warning !== null;
      editor.description = warning ? text(warning) : help;
      // Under the title: a switch renders it in its label, once.
      editor.descriptionLocation = warning ? 'underTitle' : helpLocation;
      editor.updateElementCss();
    };
    update();
    options.survey.onValueChanged.add(update);
  });
}
