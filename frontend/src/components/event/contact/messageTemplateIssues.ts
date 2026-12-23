import { useI18n } from 'vue-i18n';
import type { MessageTemplateIssue } from '@inscriva/common/message-template';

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
