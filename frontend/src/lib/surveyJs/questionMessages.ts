import type { SurveyCreatorModel } from 'survey-creator-core';
import type { Question } from 'survey-core';

export interface QuestionMessage {
  text: string;
  action?: string;
  onClick?: () => void;
}

/** Built when the panel is drawn, so it follows the current locale. */
export type QuestionMessageFactory = () => QuestionMessage;

export type SetQuestionMessage = (
  question: Question,
  message: QuestionMessageFactory | null,
) => void;

const sourcesByCreator = new WeakMap<SurveyCreatorModel, string[]>();

// Runtime only, so it never reaches the saved form. A model property rather
// than a side table: the message panel redraws when it changes.
const propertyOf = (source: string) => `message:${source}`;

function messageOf(
  question: Question,
  source: string,
): QuestionMessageFactory | null {
  return (
    (question.getPropertyValue(
      propertyOf(source),
    ) as QuestionMessageFactory | null) ?? null
  );
}

function sourcesOf(creator: SurveyCreatorModel): string[] {
  const known = sourcesByCreator.get(creator);
  if (known) {
    return known;
  }

  const sources: string[] = [];
  sourcesByCreator.set(creator, sources);
  creator.onCreateCustomMessagePanel.add((_, panel) => {
    const message = sources
      .map((source) => messageOf(panel.question, source))
      .find((factory) => factory !== null)?.();
    if (!message) {
      return;
    }
    panel.messageText = message.text;
    panel.actionText = message.action ?? '';
    panel.onClick = message.onClick ?? (() => undefined);
  });

  return sources;
}

/**
 * A check's message on the questions of the design surface. SurveyJS shows a
 * single message panel per question, so checks share it: the one added first
 * shows its message when several have one.
 */
export function addQuestionMessages(
  creator: SurveyCreatorModel,
  source: string,
): SetQuestionMessage {
  const sources = sourcesOf(creator);
  sources.push(source);

  return (question, message) => {
    question.setPropertyValue(propertyOf(source), message);
    question.setPropertyValue(
      'isMessagePanelVisible',
      sources.some((key) => messageOf(question, key) !== null),
    );
  };
}
