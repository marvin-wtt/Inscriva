import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { docsUrl } from './docsUrl';

// The app's own sources, for the pages it links to.
const sources = import.meta.glob<string>(
  ['/src/**/*.{vue,ts}', '!**/*.vitest.*'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);
const linked = Object.values(sources).flatMap((source) =>
  [...source.matchAll(/docsUrl\(\s*'([^'#]+)/g)].map(([, path]) => path!),
);

describe('docsUrl', () => {
  it('is only given pages that exist', () => {
    const missing = linked.filter(
      (path) => !existsSync(resolve(`../docs/src/${path}.md`)),
    );

    expect(linked).not.toEqual([]);
    expect(missing).toEqual([]);
  });

  it('links the docs home without a path', () => {
    expect(docsUrl()).toBe('/docs/');
  });

  it('links a page below /docs/', () => {
    expect(docsUrl('organizers/registration-form')).toBe(
      '/docs/organizers/registration-form',
    );
  });

  it('ignores leading slashes', () => {
    expect(docsUrl('/self-hosting#quick-start')).toBe(
      '/docs/self-hosting#quick-start',
    );
  });
});
