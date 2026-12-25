import { useI18n } from 'vue-i18n';
import type { MessageTemplateIssue } from '@inscriva/common/message-template';

/** What is wrong with a piece of template, in the reader's words. */
export type TemplateIssues = (source: string) => string[];

/** Marks a chip whose piece of template has issues, saying which. */
export function markIssues(dom: HTMLElement, issues: string[]) {
  dom.classList.toggle('template-issue', issues.length > 0);
  if (issues.length > 0) {
    dom.title = issues.join('\n');
  } else {
    dom.removeAttribute('title');
  }
}

export function useMessageTemplateIssueMessage() {
  const { t } = useI18n({ useScope: 'global' });

  return (issue: MessageTemplateIssue): string => {
    switch (issue.code) {
      case 'syntax/invalid':
        return t('messageTemplates.issue.syntax');
      case 'variable/unknown':
        return t('messageTemplates.issue.variable', { path: issue.path });
      case 'field/unknown':
        return t('messageTemplates.issue.field', { field: issue.field });
      case 'internalField/unknown':
        return t('messageTemplates.issue.internalField', {
          field: issue.field,
        });
      case 'field/sensitive':
        return t('messageTemplates.issue.sensitive', { field: issue.field });
      case 'value/unknown':
        return t('messageTemplates.issue.value', {
          field: issue.field,
          value: issue.value,
        });
    }
  };
}
