import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

// An inline script: `<script>` (or with attributes) but without `src`.
const INLINE_SCRIPT = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;

/**
 * Writes `csp.json` next to the built pages: the sha256 source of every inline
 * script they contain (VitePress inlines its dark-mode check and site data).
 * The backend adds them to `script-src` for `/docs`, which otherwise blocks
 * inline scripts like the rest of the app.
 */
export async function writeScriptHashes(outDir: string): Promise<void> {
  const hashes = new Set<string>();

  const entries = await readdir(outDir, { recursive: true });
  for (const entry of entries) {
    if (!entry.endsWith('.html')) {
      continue;
    }

    const html = await readFile(path.join(outDir, entry), 'utf8');
    for (const [, body] of html.matchAll(INLINE_SCRIPT)) {
      if (body === undefined || body.trim() === '') {
        continue;
      }
      const digest = createHash('sha256').update(body).digest('base64');
      hashes.add(`'sha256-${digest}'`);
    }
  }

  await writeFile(
    path.join(outDir, 'csp.json'),
    JSON.stringify({ scriptSrc: [...hashes].sort() }, null, 2) + '\n',
  );
}
