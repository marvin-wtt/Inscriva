import { createRequire } from 'node:module';
import path from 'node:path';
import htmlToPdfmake from 'html-to-pdfmake';
import { JSDOM } from 'jsdom';
import MarkdownIt from 'markdown-it';
import pdfmake from 'pdfmake';
import type {
  Content,
  CustomTableLayout,
  TDocumentDefinitions,
  TFontDictionary,
} from 'pdfmake/interfaces';

const require = createRequire(import.meta.url);
const fontDirectory = path.dirname(require.resolve('pdfmake/fonts/Roboto.js'));

pdfmake.setFonts(require('pdfmake/fonts/Roboto.js') as TFontDictionary);
// Documents are self-contained: no remote images, no files but the fonts.
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy((file) =>
  path.resolve(file).startsWith(fontDirectory + path.sep),
);

const PAGE_MARGIN = 56;
const CONTENT_WIDTH = 595.28 - 2 * PAGE_MARGIN;
const MUTED = '#5f6368';

// The same preset as the frontend's converter, so both read a text alike.
const markdown = new MarkdownIt();
// An image would be fetched; its alt text is what the reader needs.
markdown.renderer.rules.image = (tokens, idx) =>
  markdown.utils.escapeHtml(tokens[idx].content);
// Newlines in the HTML would become blank lines; line breaks are `<br>` only.
markdown.renderer.rules.softbreak = () => ' ';
markdown.renderer.rules.hardbreak = () => '<br>';
markdown.renderer.rules.hr = () =>
  `<hr data-pdfmake='${JSON.stringify({ width: CONTENT_WIDTH, color: MUTED })}'>`;

const { window } = new JSDOM('');

const quoteLayout: CustomTableLayout = {
  hLineWidth: () => 0,
  vLineWidth: (i) => (i === 0 ? 2 : 0),
  vLineColor: () => MUTED,
  paddingLeft: () => 10,
  paddingRight: () => 0,
};

/** Markdown as pdfmake content. */
export function markdownToPdfContent(source: string): Content[] {
  const html = markdown.render(source).trim().replace(/>\n+</g, '><');
  const content = htmlToPdfmake(html, {
    window,
    defaultStyles: {
      h1: { fontSize: 16, marginTop: 14, marginBottom: 6 },
      h2: { fontSize: 15, marginTop: 14, marginBottom: 6 },
      h3: { fontSize: 13, marginTop: 12, marginBottom: 4 },
      h4: { fontSize: 11.5, marginTop: 10, marginBottom: 4 },
      h5: { fontSize: 10.5, marginTop: 8, marginBottom: 4 },
      h6: { fontSize: 10.5, italics: true, marginTop: 8, marginBottom: 4 },
      p: { margin: [0, 0, 0, 8] },
      a: { color: '#1a5fb4' },
      ul: { marginBottom: 8 },
      ol: { marginBottom: 8 },
      pre: { marginBottom: 8 },
      code: { fontSize: 9.5, background: '#eeeeee' },
      blockquote: { italics: true },
    },
    customTag: ({ element, ret }) =>
      element.nodeName === 'BLOCKQUOTE'
        ? {
            table: { widths: ['*'], body: [[ret]] },
            layout: quoteLayout,
            marginBottom: 8,
          }
        : ret,
  }) as Content | Content[];

  return Array.isArray(content) ? content : [content];
}

export interface MarkdownPdfOptions {
  title: string;
  /** A line under the title, e.g. the version. */
  subtitle?: string;
  /** Left side of every page's footer; the page number is on the right. */
  footer?: string;
  /** BCP 47 tag, for screen readers and hyphenation. */
  language?: string;
  markdown: string;
}

export function renderMarkdownPdf(
  options: MarkdownPdfOptions,
): Promise<Buffer> {
  const definition: TDocumentDefinitions = {
    info: { title: options.title },
    language: options.language,
    pageSize: 'A4',
    pageMargins: [PAGE_MARGIN, PAGE_MARGIN, PAGE_MARGIN, PAGE_MARGIN],
    footer: (currentPage, pageCount) => ({
      columns: [
        { text: options.footer ?? '' },
        {
          text: `${currentPage.toString()} / ${pageCount.toString()}`,
          alignment: 'right',
          width: 'auto',
        },
      ],
      style: 'footer',
      margin: [PAGE_MARGIN, 16, PAGE_MARGIN, 0],
    }),
    content: [
      { text: options.title, style: 'title' },
      ...(options.subtitle
        ? [{ text: options.subtitle, style: 'subtitle' }]
        : []),
      ...markdownToPdfContent(options.markdown),
    ],
    defaultStyle: { font: 'Roboto', fontSize: 10.5, lineHeight: 1.3 },
    styles: {
      title: { fontSize: 22, bold: true, margin: [0, 0, 0, 4] },
      subtitle: { color: MUTED, margin: [0, 0, 0, 20] },
      footer: { fontSize: 8.5, color: MUTED },
    },
  };

  return pdfmake.createPdf(definition).getBuffer();
}
