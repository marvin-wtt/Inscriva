import type { SurveyCreatorModel } from 'survey-creator-core';
import {
  Action,
  type Base,
  MatrixDropdownColumn,
  type PanelModelBase,
  type Question,
  SvgRegistry,
} from 'survey-core';
import {
  EVENT_DATA_TYPE_PROPERTY,
  eventDataTagPrivacyCategory,
  eventDataTypeOf,
  formDataCoverage,
  type DataCoverageContext,
  type DataQuestionIssue,
  type EssentialDataTag,
  type FormDataCoverage,
} from '@inscriva/common/form';
import { addQuestionMessages } from './questionMessages';
import { addToBothToolbars, type ToolbarPlacement } from './creatorToolbars';

SvgRegistry.registerIcon(
  'form-check',
  '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M20 3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM10 17H5v-2h5v2zm0-4H5v-2h5v2zm0-4H5V7h5v2zm4.82 6L12 12.16l1.41-1.41 1.41 1.42L17.99 9l1.42 1.42L14.82 15z"/></svg>',
);

/**
 * What a question's note offers: a change made right away, or the setting to
 * change opened in the property grid.
 */
export type DataCoverageFix =
  'require' | 'show' | 'untag' | 'condition' | 'entries' | 'retag';

/** What was picked in the check's dialog. */
export type FormCheckPick =
  | { kind: 'select'; issue: DataQuestionIssue }
  | { kind: 'add'; tag: EssentialDataTag };

export interface DataCoverageOptions {
  message: (issue: DataQuestionIssue) => string;
  fix: (fix: DataCoverageFix) => string;
  /** The toolbar label, given how many findings need a look. */
  label: (warnings: number) => string;
  /**
   * Restricted access: tags are locked and no question can be added, so no
   * fix touches either.
   */
  restricted?: boolean;
  /** The event the form is checked against, as its groups' languages. */
  context?: DataCoverageContext;
  /** Opens a property in the grid, in a mode that shows it. */
  openProperty: (element: Base, property: string) => void;
  /** The title of an added question, by locale. */
  questionTitle: (tag: EssentialDataTag) => Record<string, string>;
  /** Shows the whole check; resolves to what was picked, if anything. */
  open: (
    coverage: FormDataCoverage,
    options: { canAdd: boolean },
  ) => Promise<FormCheckPick | undefined>;
}

const WARNING_CSS = 'form-check-action--warning';

// Where a question for missing data goes: beside the related one.
const NEIGHBOURS: Record<
  EssentialDataTag,
  { tag: EssentialDataTag; after: boolean }[]
> = {
  first_name: [
    { tag: 'last_name', after: false },
    { tag: 'email', after: false },
  ],
  last_name: [
    { tag: 'first_name', after: true },
    { tag: 'email', after: false },
  ],
  email: [
    { tag: 'last_name', after: true },
    { tag: 'first_name', after: true },
  ],
};

type Fix = { fix: DataCoverageFix; apply: () => void };

/**
 * How reliably the form collects the data the platform reads off its tags
 * (`formDataCoverage`): a note on each question concerned, with the change
 * that fixes it, and a designer toolbar action listing everything — with a
 * question to add for missing data — while there is something to list. Hints
 * only: nothing is refused. Recomputed on `refresh()`, which the editor calls
 * after each save.
 */
export function attachDataCoverage(
  creator: SurveyCreatorModel,
  options: DataCoverageOptions,
) {
  const setMessage = addQuestionMessages(creator, 'dataCoverage');
  const restricted = options.restricted ?? false;
  let coverage = formDataCoverage(creator.survey, options.context);

  const open =
    (element: Base, property: string): Fix['apply'] =>
    () =>
      options.openProperty(element, property);

  function fixOf({
    kind,
    element,
    question,
    cause,
  }: DataQuestionIssue): Fix | null {
    // A column has no box of its own: its matrix opens on the columns.
    const tagTarget =
      element instanceof MatrixDropdownColumn ? question : element;
    const tagProperty =
      element instanceof MatrixDropdownColumn
        ? 'columns'
        : EVENT_DATA_TYPE_PROPERTY;

    switch (kind) {
      case 'optional':
        switch (cause.property) {
          case 'isRequired':
            return {
              fix: 'require',
              apply: () => cause.element.setPropertyValue('isRequired', true),
            };
          case 'visibleIf':
          case 'requiredIf':
            return {
              fix: 'condition',
              apply: open(cause.element, cause.property),
            };
          default:
            return {
              fix: 'entries',
              apply: open(cause.element, cause.property),
            };
        }
      case 'hidden':
        return {
          fix: 'show',
          apply: () => cause.element.setPropertyValue('visible', true),
        };
      case 'unknown':
        if (restricted) {
          return null;
        }
        return element instanceof MatrixDropdownColumn
          ? { fix: 'retag', apply: open(tagTarget, tagProperty) }
          : {
              fix: 'untag',
              apply: () =>
                element.setPropertyValue(EVENT_DATA_TYPE_PROPERTY, undefined),
            };
      default:
        return restricted
          ? null
          : { fix: 'retag', apply: open(tagTarget, tagProperty) };
    }
  }

  function messageFor(issue: DataQuestionIssue) {
    const fix = fixOf(issue);
    return () => ({
      text: options.message(issue),
      ...(fix && {
        action: options.fix(fix.fix),
        onClick: () => {
          fix.apply();
          refresh();
        },
      }),
    });
  }

  function markQuestions() {
    // A matrix shows the note of its first column raising one.
    const issues = new Map(
      [...coverage.questions].reverse().map((issue) => [issue.question, issue]),
    );
    // Dynamic panel templates too: their questions have boxes of their own.
    for (const question of creator.survey.getAllQuestions(false, true, true)) {
      const issue = issues.get(question);
      setMessage(question, issue ? messageFor(issue) : null);
    }
  }

  /** The container and position for a question of `tag`. */
  function placeFor(tag: EssentialDataTag): {
    container: PanelModelBase;
    index: number;
  } {
    const questions = creator.survey.getAllQuestions(false, true, false);
    for (const { tag: neighbourTag, after } of NEIGHBOURS[tag]) {
      // Not in a dynamic panel: its entries are copies, read once each.
      const neighbour = questions.find(
        (question: Question) =>
          eventDataTypeOf(question) === neighbourTag &&
          !question.parentQuestion,
      );
      const container = neighbour?.parent as PanelModelBase | undefined;
      if (neighbour && container) {
        const index = container.elements.indexOf(neighbour);
        return { container, index: after ? index + 1 : index };
      }
    }
    const page = creator.survey.pages[0] ?? creator.survey.addNewPage();
    return { container: page, index: page.elements.length };
  }

  function uniqueName(base: string): string {
    const taken = new Set(
      creator.survey
        .getAllQuestions(false, true, false)
        .map((question: Question) => question.name),
    );
    let name = base;
    for (let suffix = 2; taken.has(name); suffix++) {
      name = `${base}_${suffix}`;
    }
    return name;
  }

  function addQuestion(tag: EssentialDataTag) {
    const { container, index } = placeFor(tag);
    const name = uniqueName(tag);
    const question = container.addNewQuestion('text', name, index);
    question.fromJSON({
      name,
      title: options.questionTitle(tag),
      isRequired: true,
      [EVENT_DATA_TYPE_PROPERTY]: tag,
      privacyCategory: eventDataTagPrivacyCategory(tag),
      ...(tag === 'email' ? { inputType: 'email' } : {}),
    });
    creator.selectElement(question);
    refresh();
  }

  const warnings = () => coverage.missing.length + coverage.questions.length;

  function createAction({ compact }: ToolbarPlacement) {
    const action = new Action({
      id: 'form-check',
      iconName: 'icon-form-check',
      iconSize: 'auto',
      showTitle: !compact,
      action: () => void openCheck(),
    });
    const update = () => {
      action.visible =
        creator.activeTab === 'designer' &&
        warnings() +
          coverage.uncollected.length +
          coverage.unaskedLanguages.length >
          0;
      action.title = options.label(warnings());
      action.tooltip = action.title;
      action.innerCss = warnings() > 0 ? WARNING_CSS : '';
    };
    update();

    return { action, update };
  }

  const actions = addToBothToolbars(creator, createAction, 'start');
  const updateActions = () => actions.forEach((action) => action.update());
  creator.onActiveTabChanged.add(updateActions);

  async function openCheck() {
    const picked = await options.open(coverage, { canAdd: !restricted });
    if (picked?.kind === 'select') {
      creator.selectElement(picked.issue.question);
    } else if (picked?.kind === 'add') {
      addQuestion(picked.tag);
    }
  }

  function refresh() {
    coverage = formDataCoverage(creator.survey, options.context);
    markQuestions();
    updateActions();
  }

  markQuestions();

  return { refresh };
}
