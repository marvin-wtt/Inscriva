import TurndownService from 'turndown';
import type { Prisma } from '#generated/prisma/client.js';

/**
 * Legal documents switch from rich-text HTML to Markdown, the format of the
 * agreements. Underline has no Markdown form and is dropped to its text.
 */
export async function up(tx: Prisma.TransactionClient): Promise<void> {
  const turndown = new TurndownService({
    headingStyle: 'atx',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
  });
  // The editor wraps each list item in a paragraph; keep the lists tight.
  turndown.addRule('listItemParagraph', {
    filter: (node) =>
      node.nodeName === 'P' && node.parentNode?.nodeName === 'LI',
    replacement: (content, node) =>
      node.nextSibling ? `${content}\n\n` : content,
  });
  turndown.addRule('listItem', {
    filter: 'li',
    replacement: (content, node) => {
      let index = 0;
      for (let prev = node.previousSibling; prev; prev = prev.previousSibling) {
        if (prev.nodeName === 'LI') {
          index++;
        }
      }
      const prefix =
        node.parentNode?.nodeName === 'OL'
          ? `${(index + 1).toString()}. `
          : '- ';
      const body = content
        .trim()
        .replace(/\n/g, `\n${' '.repeat(prefix.length)}`);

      return `${prefix}${body}\n`;
    },
  });

  const documents = await tx.legalDocumentVersion.findMany();
  for (const document of documents) {
    const content = document.content as Record<string, string> | null;
    if (!content) {
      continue;
    }

    const converted = Object.fromEntries(
      Object.entries(content).map(([locale, html]) => [
        locale,
        turndown.turndown(html),
      ]),
    );

    await tx.legalDocumentVersion.update({
      where: { id: document.id },
      data: { content: converted },
    });
  }
}
