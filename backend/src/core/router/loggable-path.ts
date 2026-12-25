// Longer than any id (ULID, UUID): the tokens emailed links carry in their path.
const TOKEN_SEGMENT = /(?<=\/)[\w-]{40,}(?=\/|$)/g;

/**
 * A request's path as it may be logged: without its query string, and without
 * the tokens some paths carry, such as a payment link's.
 */
export function loggablePath(url: string): string {
  return url.replace(/\?.*$/s, '').replace(TOKEN_SEGMENT, '***');
}
