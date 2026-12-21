import { describe, expect, it } from 'vitest';
import { markdownToPdfContent, renderMarkdownPdf } from '#utils/markdownPdf';

// Every string in the content tree, in reading order.
function texts(node: unknown): string[] {
  if (typeof node === 'string') {
    return [node];
  }
  if (Array.isArray(node)) {
    return node.flatMap(texts);
  }
  if (typeof node === 'object' && node !== null) {
    const { text, stack, ul, ol, table } = node as Record<string, unknown>;
    return [text, stack, ul, ol, (table as { body?: unknown })?.body]
      .filter((child) => child !== undefined)
      .flatMap(texts);
  }
  return [];
}

describe('markdownToPdfContent', () => {
  it('should keep the text of every construct the editor produces', () => {
    const words = [
      'heading',
      'bold',
      'italic',
      'struck',
      'inline',
      'linked',
      'quoted',
      'item',
      'nested',
      'block',
    ];
    const source = [
      '## heading',
      '**bold** *italic* ~~struck~~ `inline` [linked](https://example.com)',
      '> quoted',
      '- item\n  - nested',
      '---',
      '```\nblock\n```',
    ].join('\n\n');

    const output = texts(markdownToPdfContent(source)).join(' ');

    for (const word of words) {
      expect(output).toContain(word);
    }
  });

  it('should lay out a table row by row', () => {
    const [table] = markdownToPdfContent(
      '| a | b |\n|---|---|\n| cell | other |',
    );
    const rows = (table as { table: { body: unknown[] } }).table.body;

    expect(rows.map((row) => texts(row))).toEqual([
      ['a', 'b'],
      ['cell', 'other'],
    ]);
  });

  it('should show an image as its alt text, never fetch it', () => {
    const content = markdownToPdfContent(
      '![signature](https://example.com/sig.png)',
    );

    expect(JSON.stringify(content)).not.toContain('"image"');
    expect(texts(content)).toContain('signature');
  });

  it('should continue an ordered list from its first number', () => {
    const [list] = markdownToPdfContent('3. third\n4. fourth');

    expect(list).toMatchObject({ start: 3 });
  });

  it('should link only the link text', () => {
    const [paragraph] = markdownToPdfContent(
      'see [the rules](https://example.com/rules) here',
    );
    const runs = (paragraph as { text: { text: string; link?: string }[] })
      .text;

    expect(runs.filter((run) => run.link)).toEqual([
      expect.objectContaining({
        text: 'the rules',
        link: 'https://example.com/rules',
      }),
    ]);
  });

  it('should break a line only at a hard break', () => {
    const [paragraph] = markdownToPdfContent('one\ntwo\\\nthree');

    expect(texts(paragraph).join('')).toBe('one two\nthree');
  });
});

describe('renderMarkdownPdf', () => {
  it('should render a PDF with the bundled fonts', async () => {
    const pdf = await renderMarkdownPdf({
      title: 'Smlouva',
      markdown: 'Žluťoučký kůň, zażółć gęślą jaźń',
    });

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
