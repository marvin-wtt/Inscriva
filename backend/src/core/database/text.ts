/**
 * `text` without what PostgreSQL refuses: NUL characters, and halves of
 * characters outside the basic plane (such as a cut emoji), which become `\uFFFD`.
 */
export function storableText(text: string): string {
  return text.replaceAll('\0', '').toWellFormed();
}
