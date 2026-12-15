import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import {
  type CountryCode,
  findPhoneNumbersInText,
  isSupportedCountry,
} from 'libphonenumber-js';

export interface PhoneRange {
  from: number;
  to: number;
  href: string;
}

// The library reads "15.12.2026, 08" as a number: no number has these.
const NOT_A_NUMBER = /[,:]|\b\d{1,2}\.\d{1,2}\.\d{2,4}\b/;

/** Valid phone numbers in a text; national ones read in `country`. */
export function phoneNumberRanges(
  text: string,
  country?: string,
): PhoneRange[] {
  const code = country?.toUpperCase();
  const defaultCountry: CountryCode | undefined =
    code && isSupportedCountry(code) ? code : undefined;

  return findPhoneNumbersInText(text, defaultCountry && { defaultCountry })
    .filter(
      ({ startsAt, endsAt }) =>
        !NOT_A_NUMBER.test(text.slice(startsAt, endsAt)),
    )
    .map(({ startsAt, endsAt, number }) => ({
      from: startsAt,
      to: endsAt,
      href: number.getURI(),
    }));
}

/**
 * Shows phone numbers written in a note as links that call them, without
 * storing a link: nobody has to know a button for it.
 */
export const PhoneLinks = Extension.create<{ country: string | undefined }>({
  name: 'phoneLinks',

  addOptions() {
    return { country: undefined };
  },

  addProseMirrorPlugins() {
    const { country } = this.options;

    return [
      new Plugin({
        key: new PluginKey('phoneLinks'),
        props: {
          decorations(state) {
            const decorations: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (
                !node.isText ||
                !node.text ||
                node.marks.some((mark) => mark.type.name === 'link')
              ) {
                return;
              }
              for (const range of phoneNumberRanges(node.text, country)) {
                decorations.push(
                  Decoration.inline(pos + range.from, pos + range.to, {
                    nodeName: 'a',
                    href: range.href,
                  }),
                );
              }
            });
            return DecorationSet.create(state.doc, decorations);
          },
        },
      }),
    ];
  },
});
