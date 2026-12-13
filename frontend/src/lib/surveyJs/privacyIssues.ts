import type { SurveyCreatorModel } from 'survey-creator-core';
import { type Question, QuestionMatrixDropdownModelBase } from 'survey-core';
import {
  consentBasedCategories,
  formPrivacyIssues,
  privacyCategoryOf,
  type FormPrivacyIssues,
} from '@inscriva/common/form';
import {
  privacyIssueKind,
  type FormPrivacyIssueKind,
} from '@inscriva/common/domain/privacy';
import type { ComposedPrivacyNotice } from '@inscriva/common/privacy';
import {
  consentQuestionJson,
  type ConsentQuestionTexts,
} from './consentQuestion';
import { addQuestionMessages } from './questionMessages';

/**
 * Why a question keeps the event from taking registrations, or `required`: a
 * consent-based answer is mandatory, so registering depends on consent.
 */
type QuestionPrivacyIssueKind = FormPrivacyIssueKind | 'required';

export interface QuestionPrivacyIssue {
  kind: QuestionPrivacyIssueKind;
  category: string;
  /** The matrix column carrying the tag, when it is not the question's own. */
  column?: string;
}

export interface PrivacyIssueOptions {
  message: (issue: QuestionPrivacyIssue) => string;
  action: (kind: QuestionPrivacyIssueKind) => string;
  /** The wording of a consent question covering one category. */
  consentTexts: (category: string) => ConsentQuestionTexts;
  openPrivacySettings: () => void;
}

/** What the form check found, and the categories that rely on consent. */
interface FormPrivacyState {
  issues: FormPrivacyIssues;
  consentBased: ReadonlySet<string>;
  /**
   * Whether the notice is guided: only then can a category be given another
   * basis, which the note on a required question points to.
   */
  guided: boolean;
}

interface TaggedElement {
  category: unknown;
  required: boolean;
}

function issueFor(
  { category, required }: TaggedElement,
  { issues, consentBased, guided }: FormPrivacyState,
): QuestionPrivacyIssue | null {
  if (typeof category !== 'string') {
    return null;
  }
  // A blocking issue first: it has to be fixed either way.
  const kind =
    privacyIssueKind(category, issues) ??
    (guided && required && consentBased.has(category) ? 'required' : null);
  return kind ? { kind, category } : null;
}

function isRequired(json: { isRequired?: unknown; requiredIf?: unknown }) {
  return json.isRequired === true || !!json.requiredIf;
}

/**
 * The issue a question raises: by its own tag, or for a matrix by its first
 * column raising one, as a column has no box of its own to show it in.
 */
function questionPrivacyIssue(
  question: Question,
  state: FormPrivacyState,
): QuestionPrivacyIssue | null {
  const own = issueFor(
    {
      category: privacyCategoryOf(question),
      required: question.isRequired || !!question.requiredIf,
    },
    state,
  );
  if (own || !(question instanceof QuestionMatrixDropdownModelBase)) {
    return own;
  }

  for (const column of question.columns) {
    // Off the JSON, where the form check reads column tags too.
    const json = column.toJSON() as {
      privacyCategory?: unknown;
      isRequired?: unknown;
      requiredIf?: unknown;
    };
    const issue = issueFor(
      { category: json.privacyCategory, required: isRequired(json) },
      state,
    );
    if (issue) {
      return { ...issue, column: column.title || column.name };
    }
  }
  return null;
}

/**
 * Marks every question that keeps the event from taking registrations
 * (architecture/privacy.md, 5) with a message panel on the design surface, linking to
 * the fix: the privacy settings, or a consent question for its category. A
 * required consent-based question gets a note, never a block.
 * Marks are recomputed on `refresh()`, which the editor calls after each save.
 */
export function attachPrivacyIssues(
  creator: SurveyCreatorModel,
  options: PrivacyIssueOptions,
) {
  // Undefined until the published notice is known: nothing to compare yet.
  let notice: ComposedPrivacyNotice | null | undefined;
  const setMessage = addQuestionMessages(creator, 'privacy');

  function messageFor(issue: QuestionPrivacyIssue) {
    return () => ({
      text: options.message(issue),
      action: options.action(issue.kind),
      onClick:
        issue.kind === 'uncovered'
          ? () => addConsentQuestion(issue.category)
          : options.openPrivacySettings,
    });
  }

  function refresh() {
    if (notice === undefined) {
      return;
    }
    const state: FormPrivacyState = {
      issues: formPrivacyIssues(creator.JSON, notice),
      consentBased: consentBasedCategories(notice),
      guided: notice?.mode === 'builder',
    };
    // Dynamic panel templates too: their questions have boxes of their own.
    for (const question of creator.survey.getAllQuestions(false, true, true)) {
      const issue = questionPrivacyIssue(question, state);
      setMessage(question, issue ? messageFor(issue) : null);
    }
  }

  // One category per consent: unrelated purposes are never asked together.
  function addConsentQuestion(category: string) {
    const page = creator.survey.pages.at(-1);
    if (!page) {
      return;
    }
    const json = consentQuestionJson(
      creator.survey,
      [category],
      options.consentTexts(category),
    );
    const question = page.addNewQuestion('boolean', json.name);
    question.fromJSON(json);
    creator.selectElement(question);
    refresh();
  }

  return {
    setNotice(published: ComposedPrivacyNotice | null) {
      notice = published;
      refresh();
    },
    refresh,
  };
}
