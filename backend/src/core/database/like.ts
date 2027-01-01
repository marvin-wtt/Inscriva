/** `text` for a `like` or `ilike` pattern, matching only itself. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, '\\$&');
}

/** A pattern for texts that contain `text`. */
export const containing = (text: string) => `%${escapeLike(text)}%`;
