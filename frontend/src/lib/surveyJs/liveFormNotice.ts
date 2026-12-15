import type { SurveyCreatorModel } from 'survey-creator-core';
import { Action } from 'survey-core';
import { addToBothToolbars } from './creatorToolbars';

const WARNING_CSS = 'form-check-action--warning';

export interface LiveFormNoticeOptions {
  /** Short, for the toolbar. */
  label: string;
  /** The whole notice, shown on click. */
  message: string;
}

/**
 * A standing toolbar notice while registration is open: every saved change
 * sends anyone filling in the form back to the start (`formVersion`).
 */
export function attachLiveFormNotice(
  creator: SurveyCreatorModel,
  options: LiveFormNoticeOptions,
): { setOpen: (open: boolean) => void } {
  const actions = addToBothToolbars(
    creator,
    ({ compact }) => ({
      action: new Action({
        id: 'live-form-notice',
        iconName: 'icon-warning-24x24',
        iconSize: 'auto',
        title: options.label,
        tooltip: options.message,
        showTitle: !compact,
        innerCss: WARNING_CSS,
        visible: false,
        action: () => creator.notify(options.message, 'info'),
      }),
    }),
    'start',
  );

  return {
    setOpen(open) {
      for (const { action } of actions) {
        action.visible = open;
      }
    },
  };
}
