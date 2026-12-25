import {
  QuestionBooleanModel,
  QuestionFileModel,
  QuestionHtmlModel,
  QuestionMatrixDropdownModelBase,
  QuestionMatrixDynamicModel,
  QuestionMatrixModel,
  QuestionMultipleTextModel,
  QuestionPanelDynamicModel,
  QuestionRankingModel,
  QuestionSelectBase,
  type ItemValue,
  type LocalizableString,
  type PanelModelBase,
  type Question,
  type SurveyModel,
} from 'survey-core';
import type {
  ProofAnswer,
  ProofRecord,
  ProofRecords,
} from '../entities/ProofRecord.js';
import { answerPathOf } from './answerPaths.js';
import { displayValueOf } from './displayValue.js';
import { isKeptAsProof } from './properties/accessors.js';
import { isSensitiveQuestion, isShown } from './privacyTags.js';

const LABEL_SEPARATOR = ' > ';

const textOf = (text: LocalizableString | undefined | null): string =>
  text?.calculatedText ?? '';

const joinLabel = (...parts: (string | undefined)[]): string | undefined =>
  parts.filter((part) => !!part).join(LABEL_SEPARATOR) || undefined;

function titleOf(question: Question): string {
  return question instanceof QuestionHtmlModel
    ? textOf(question.locHtml as LocalizableString)
    : textOf(question.locTitle);
}

function textsOf(element: {
  locTitle?: LocalizableString | null;
  locDescription?: LocalizableString | null;
}): string[] {
  return [textOf(element.locTitle), textOf(element.locDescription)];
}

/** Outermost first: page, panels, and any container the question sits in. */
function contextOf(question: Question): string[] {
  const parts: string[] = [];
  let element: Question | null = question;
  while (element) {
    let container = element.parent as PanelModelBase | null;
    while (container) {
      parts.unshift(...textsOf(container));
      container = container.parent;
    }
    // Typed as always set, but null for a question that is not nested.
    const owner = element.parentQuestion as Question | null;
    if (owner) {
      parts.unshift(...textsOf(owner));
    }
    element = owner;
  }

  return parts.filter((part) => part !== '');
}

function choicesOf(question: Question): string[] | undefined {
  if (question instanceof QuestionSelectBase) {
    return question.visibleChoices.map((choice) => textOf(choice.locText));
  }
  if (question instanceof QuestionMatrixModel) {
    return (question.visibleColumns as ItemValue[]).map((column) =>
      textOf(column.locText),
    );
  }

  return undefined;
}

function asText(value: unknown): string {
  switch (typeof value) {
    case 'string':
      return value;
    case 'number':
    case 'boolean':
    case 'bigint':
      return String(value);
    case 'object':
      return value === null ? '' : JSON.stringify(value);
    default:
      return '';
  }
}

const answerLine = (
  value: string,
  label: string | undefined,
  path: string,
): ProofAnswer => (label ? { label, value, path } : { value, path });

const shownAndNotSensitive = (question: Question) =>
  isShown(question) && !isSensitiveQuestion(question);

/** What a question holds, line by line; labels say where inside it. */
function answerOf(
  question: Question,
  locale: string,
  prefix?: string,
): ProofAnswer[] {
  if (question instanceof QuestionPanelDynamicModel) {
    return question.visiblePanels.flatMap((panel, index) =>
      panel.questions
        .filter(shownAndNotSensitive)
        .flatMap((inner) =>
          answerOf(
            inner,
            locale,
            joinLabel(prefix, `#${String(index + 1)}`, titleOf(inner)),
          ),
        ),
    );
  }
  if (question instanceof QuestionMatrixDropdownModelBase) {
    const dynamic = question instanceof QuestionMatrixDynamicModel;
    return question.visibleRows.flatMap((row, index) => {
      const rowLabel = dynamic
        ? `#${String(index + 1)}`
        : textOf((row as { locText?: LocalizableString }).locText);

      return row.cells
        .filter((cell) => shownAndNotSensitive(cell.question))
        .flatMap((cell) =>
          answerOf(
            cell.question,
            locale,
            joinLabel(prefix, rowLabel, textOf(cell.column.locTitle)),
          ),
        );
    });
  }
  if (question instanceof QuestionMatrixModel) {
    const columns = question.visibleColumns as ItemValue[];
    return question.visibleRows
      .filter((row) => row.value != null && row.value !== '')
      .map((row) =>
        answerLine(
          [row.value as unknown]
            .flat()
            .map(
              (value) =>
                textOf(
                  columns.find((column) => column.value === value)?.locText,
                ) || asText(value),
            )
            .join(', '),
          joinLabel(prefix, textOf(row.locText)),
          answerPathOf(question),
        ),
      );
  }
  if (question instanceof QuestionMultipleTextModel) {
    return question.items.flatMap((item) =>
      answerOf(item.editor, locale, joinLabel(prefix, textOf(item.locTitle))),
    );
  }

  const lines: ProofAnswer[] = [];
  const path = answerPathOf(question);
  const line = (value: string, label?: string) => {
    if (value !== '') {
      lines.push(answerLine(value, label, path));
    }
  };

  if (
    question instanceof QuestionSelectBase &&
    !(question instanceof QuestionRankingModel)
  ) {
    const selected = question.visibleChoices
      .filter((choice) => question.isItemSelected(choice))
      .map((choice) => textOf(choice.locText));
    line(
      selected.length > 0
        ? selected.join(', ')
        : question.isEmpty()
          ? ''
          : asText(question.displayValue),
      prefix,
    );
    if (question.isOtherSelected) {
      line(
        asText(question.otherValue),
        joinLabel(prefix, textOf(question.otherItem.locText)),
      );
    }
  } else if (question instanceof QuestionFileModel) {
    const files: unknown[] = [question.value as unknown].flat();
    line(
      files
        .map((file) => asText((file as { name?: unknown } | null)?.name))
        .filter((name) => name !== '')
        .join(', '),
      prefix,
    );
  } else if (!question.isEmpty()) {
    line(asText(displayValueOf(question, locale)), prefix);
  }

  // One comment box serves both on a choice question with "Other".
  const otherText =
    question instanceof QuestionSelectBase && question.isOtherSelected
      ? question.otherValue
      : undefined;
  if (question.hasComment && question.comment !== otherText) {
    line(
      asText(question.comment),
      joinLabel(prefix, textOf(question.locCommentText as LocalizableString)),
    );
  }

  return lines;
}

/**
 * The records of every question kept as proof that the person can see,
 * answered or not. Client and server build them alike, so their wording can
 * be compared (`differingProofPaths`).
 */
export function proofRecords(survey: SurveyModel): ProofRecords {
  const records: ProofRecords = {};

  for (const question of survey.getAllQuestions(false, false, true)) {
    if (!isKeptAsProof(question) || !isShown(question)) {
      continue;
    }

    const path = answerPathOf(question);
    const description = textOf(question.locDescription);
    const choices = choicesOf(question);
    records[path] = {
      context: contextOf(question),
      title: titleOf(question),
      ...(description ? { description } : {}),
      ...(choices ? { choices } : {}),
      ...(isSensitiveQuestion(question)
        ? { sensitive: true as const }
        : {
            answer: withOwnPathsOmitted(
              answerOf(question, survey.locale),
              path,
            ),
          }),
    };
  }

  return records;
}

/**
 * Every text the questions kept as proof showed, those inside them included.
 * Unlike the records, it has the rows and nested questions left unanswered.
 */
export function proofShownTexts(survey: SurveyModel): string[] {
  return survey
    .getAllQuestions(false, false, true)
    .filter((question) => isKeptAsProof(question) && isShown(question))
    .flatMap(shownTextsOf);
}

function shownTextsOf(question: Question): string[] {
  return [
    ...contextOf(question),
    titleOf(question),
    textOf(question.locDescription),
    ...(choicesOf(question) ?? []),
    ...labelsOf(question),
    ...innerTextsOf(question),
  ];
}

/** The labels of a yes/no question's answers and of a comment box. */
function labelsOf(question: Question): string[] {
  return [
    ...(question instanceof QuestionBooleanModel
      ? [question.locLabelTrue, question.locLabelFalse].map((label) =>
          textOf(label as LocalizableString),
        )
      : []),
    ...(question.hasComment
      ? [textOf(question.locCommentText as LocalizableString)]
      : []),
  ];
}

function innerTextsOf(question: Question): string[] {
  if (question instanceof QuestionPanelDynamicModel) {
    return question.visiblePanels.flatMap((panel) =>
      panel.questions.filter(isShown).flatMap(shownTextsOf),
    );
  }
  if (question instanceof QuestionMatrixDropdownModelBase) {
    return question.visibleRows.flatMap((row) => [
      textOf((row as { locText?: LocalizableString }).locText),
      ...row.cells
        .filter((cell) => isShown(cell.question))
        .flatMap((cell) => [
          textOf(cell.column.locTitle),
          ...shownTextsOf(cell.question),
        ]),
    ]);
  }
  if (question instanceof QuestionMatrixModel) {
    return question.visibleRows.map((row) => textOf(row.locText));
  }
  if (question instanceof QuestionMultipleTextModel) {
    return question.items.map((item) => textOf(item.locTitle));
  }

  return [];
}

/** A line names its question only where that is not the record's own. */
function withOwnPathsOmitted(
  lines: ProofAnswer[],
  recordPath: string,
): ProofAnswer[] {
  return lines.map(({ path, ...line }) =>
    path === recordPath ? line : { ...line, path },
  );
}

const within = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}.`);

/**
 * `records` without the answers of questions sensitive in `survey` now — one
 * tagged after the registration was made. A record of a sensitive question,
 * or one inside it, keeps its wording only; a container loses just the lines
 * of its sensitive parts. Null when nothing changes.
 */
export function withoutSensitiveProof(
  records: ProofRecords,
  survey: SurveyModel,
): ProofRecords | null {
  const sensitive = survey
    .getAllQuestions(false, false, true)
    .filter(isSensitiveQuestion)
    .map(answerPathOf);

  const result: ProofRecords = {};
  let changed = false;
  for (const [path, record] of Object.entries(records)) {
    const next = withoutSensitiveLines(path, record, sensitive);
    changed ||= next !== record;
    result[path] = next;
  }

  return changed ? result : null;
}

/** `record` without the answer lines of `sensitive` questions; itself if none. */
function withoutSensitiveLines(
  path: string,
  record: ProofRecord,
  sensitive: string[],
): ProofRecord {
  if (record.answer === undefined) {
    return record;
  }

  if (sensitive.some((other) => within(path, other))) {
    const wording: ProofRecord = { ...record, sensitive: true };
    delete wording.answer;
    return wording;
  }

  // Lines without a path are the record's own question, not sensitive.
  const inner = sensitive.filter((other) => within(other, path));
  const answer = record.answer.filter(
    ({ path: source }) =>
      source === undefined || !inner.some((other) => within(source, other)),
  );

  return answer.length === record.answer.length
    ? record
    : { ...record, answer };
}
