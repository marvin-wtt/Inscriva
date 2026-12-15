import {
  editorLocalization,
  type IPropertyGridEditor,
} from 'survey-creator-core';
import { LANGUAGES_EDITOR } from '@inscriva/common/form';
import { LANGUAGE_CODES, languageName } from '@inscriva/common/utils';

// Every language by its name in the editor's locale; picked in order, so the
// question asks them as they were picked.
const editor: IPropertyGridEditor = {
  fit: (prop) => prop.type === LANGUAGES_EDITOR,
  getJSON: () => {
    const locale = editorLocalization.currentLocale || 'en';

    return {
      type: 'tagbox',
      choices: LANGUAGE_CODES.map((code) => ({
        value: code,
        text: languageName(code, locale),
      })),
      choicesOrder: 'asc',
      searchEnabled: true,
      hideSelectedItems: true,
    };
  },
};

export default editor;
