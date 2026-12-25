import { copyToClipboard } from 'quasar';

/**
 * Copies a text that still has to be fetched. Safari only lets a click write
 * to the clipboard while it is handled, so the write starts at once and gets
 * its text later. Rejects when fetching or copying fails.
 */
export async function copyPending(text: Promise<string>): Promise<void> {
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    await copyToClipboard(await text);
    return;
  }

  await navigator.clipboard.write([
    new ClipboardItem({
      'text/plain': text.then(
        (value) => new Blob([value], { type: 'text/plain' }),
      ),
    }),
  ]);
}
