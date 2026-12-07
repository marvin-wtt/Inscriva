import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { docsPath } from '#utils/paths';

/**
 * The user documentation (the `docs` workspace's VitePress build) at `/docs`.
 * Served by the instance itself so the pages always match its version.
 *
 * Without a build (a dev checkout that never ran `npm run build --workspace
 * docs`) nothing is mounted and `/docs` falls through to the SPA's not-found
 * page.
 */
export function docsRouter(): express.Router | undefined {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- a fixed build path
  if (!fs.existsSync(docsPath('index.html'))) {
    return undefined;
  }

  const router = express.Router();

  // VitePress inlines a few scripts (the dark-mode check, site data) that the
  // app-wide `script-src 'self'` blocks. The build lists their hashes in
  // `csp.json` (`docs/.vitepress/csp.ts`); exactly those are allowed here.
  router.use(
    helmet.contentSecurityPolicy({
      directives: {
        scriptSrc: ["'self'", ...readScriptHashes()],
        imgSrc: ["'self'", 'data:'],
      },
    }),
  );

  router.use(
    express.static(docsPath(), {
      // `cleanUrls`: `/docs/self-hosting` is `self-hosting.html`
      extensions: ['html'],
      maxAge: 300000,
      setHeaders: (res, filePath) => {
        // Pages name the current hashed assets, so a stale copy would load
        // files a deploy removed (the same rule as the SPA shell).
        if (path.extname(filePath) === '.html') {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }),
  );

  // Unknown docs URLs get the docs' own 404 page instead of the SPA's.
  router.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }

    res
      .status(404)
      .set('Cache-Control', 'no-cache')
      // Relative to `root`: an absolute path through `.vitepress` would be
      // refused as a dotfile.
      .sendFile('404.html', { root: docsPath() });
  });

  return router;
}

function readScriptHashes(): string[] {
  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- a fixed build path
    const csp = JSON.parse(fs.readFileSync(docsPath('csp.json'), 'utf8')) as {
      scriptSrc?: unknown;
    };

    return Array.isArray(csp.scriptSrc)
      ? csp.scriptSrc.filter((hash): hash is string => typeof hash === 'string')
      : [];
  } catch {
    // Without the hashes the pages still render; only the inline scripts
    // (dark mode before hydration) are blocked.
    return [];
  }
}
