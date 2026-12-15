import { describe, expect, it } from 'vitest';
import { docsUrl } from './docsUrl';

describe('docsUrl', () => {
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
