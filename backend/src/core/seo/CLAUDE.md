# CLAUDE.md — link previews (Open Graph)

Crawlers never run the SPA, so `/` (`app/seo`), `/events/:eventId` (and the legacy
`/camps/:eventId`) are served with a `<head>` of their own. Three layers:

- **The template** — `frontend/index.html`'s head is a Handlebars template over
  `ShellContext` (`@inscriva/common/shell`); every tag the server owns (title,
  `application-name`, description, `og:*`, `twitter:card`, canonical, robots) is
  written there, once. To add a tag, add it to the template and, if it needs a
  value, a field to `ShellContext`. Two build details keep it a template:
  `htmlMinifyOptions.removeAttributeQuotes: false` (an unquoted `content={{x}}`
  would end at the value's first space), and `shellTemplatePlugin` in
  `quasar.config.ts`, which undoes Quasar's public-path prefix on templated
  `href`s and renders the template on the dev server.
- **`#core/seo/shell`** — `renderShell(context)` compiles the built shell (cached
  per path by mtime, through `compileTemplate` from `#core/mail/templating`) and
  renders it; `null` for no build or a broken template, whose callers then send
  the file as is. Every page is rendered — the `#routes/static` fallback with
  `defaultShellContext()` and each meta route with its page — so `APP_NAME`
  renames the web UI (the SPA reads `application-name` into `app_name`,
  `frontend/src/utils/appName.ts`) without rebuilding the frontend. The SPA's
  `express.static` runs with `index: false`, so `/` is never sent unrendered.
  Other deployment settings the SPA needs go in `PublicConfig`
  (`@inscriva/common/shell`): `renderShell` writes it as JSON into
  `<meta name="app-config">` on every page, `publicConfig()` reads it. Never
  `defineEnv` — the image is built once. Everything in it is public.
- **`#core/seo/metaRoute`** — `metaRoute(resolver)` owns the mechanism: resolve,
  render, set cache headers (`public, no-cache`: shareable, but the entry
  document must not outlive a deploy). A resolver returns `PageMeta` or `null`,
  and _every_ way of not producing a page — declined, no build, a template that
  does not render, a throw — continues to the next handler, which serves the
  default head. A preview is never wrong, only ever absent.
  `#core/seo/pageMeta`'s `pageShellContext` fits a page's text to a card
  (whitespace, length); `#core/seo/sitemap` is the sitemap.xml counterpart, and
  `app/seo` serves it and `robots.txt`.
- **the module** — `EventModule.registerWebRoutes()` declares the route beside its
  JSON routes; `buildEventPageMeta` turns the event into values. `#routes/web`
  collects every module's web routes and `#routes/static` mounts them ahead of the shell.

Paths are never written by hand: meta routes are declared with
`webRoutes[...]` (`@inscriva/common/routes`) and links to frontend pages
(`og:url`, emails, sitemap) built with `generateWebUrl(name, params, query?)`
from `#utils/url`. A backend link to a new page needs its frontend route name
added to `webRoutes`;
`frontend/src/router/webRoutes.vitest.spec.ts` checks the table against the router.

A resolver **must not depend on who is asking** — rendered pages are publicly
cacheable and shared between viewers.

**It publishes event data anonymously, so it must agree with
`GET /api/v1/events/:eventId`.** Visibility comes from `eventPubliclyVisible`,
the anonymous half of that route's `eventViewGuard` — narrow the anonymous rule
there and both narrow together; never inline a condition in the meta route. The
response must stay a pure function of the event (no permission branch, no
`guard()` wrapper, whose `admin` OR would make it viewer-dependent and unsafe to
cache), and its data must come from `EventResource`.
`tests/integration/app/event-meta.test.ts` asserts both properties.
