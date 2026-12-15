/**
 * A page of the user documentation, which every instance serves at `/docs`
 * (the `docs` workspace, mounted by `backend/src/routes/static.ts`), so links
 * always land on the docs of the running version.
 *
 * It is a separate site, not a route of this app: open it with a plain `href`
 * (a full page load), never through the router.
 *
 * @param path a page path below `/docs/` without the `.html` suffix, e.g.
 *   `organizers/registration-form`, optionally with a `#fragment`
 */
export function docsUrl(path = ''): string {
  return `/docs/${path.replace(/^\/+/, '')}`;
}
