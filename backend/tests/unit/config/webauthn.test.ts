import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { refineWebauthn } from '#config/schemas/auth.schema';

const schema = z
  .object({
    APP_URL: z.string(),
    WEBAUTHN_RP_ID: z.string().optional(),
    WEBAUTHN_ORIGINS: z.string().optional(),
  })
  .superRefine(refineWebauthn);

const issues = (env: z.input<typeof schema>) =>
  schema.safeParse(env).error?.issues.map((issue) => issue.path[0]) ?? [];

describe('refineWebauthn', () => {
  it('accepts the APP_URL defaults', () => {
    expect(issues({ APP_URL: 'https://app.example.com' })).toEqual([]);
  });

  it('accepts a parent domain as RP ID', () => {
    expect(
      issues({
        APP_URL: 'https://app.example.com',
        WEBAUTHN_RP_ID: 'example.com',
        WEBAUTHN_ORIGINS: 'https://app.example.com, https://example.com',
      }),
    ).toEqual([]);
  });

  it('rejects an origin outside the RP ID', () => {
    expect(
      issues({
        APP_URL: 'https://app.example.com',
        WEBAUTHN_RP_ID: 'example.com',
        WEBAUTHN_ORIGINS: 'https://notexample.com',
      }),
    ).toEqual(['WEBAUTHN_RP_ID']);
  });

  it('rejects plain http except on loopback', () => {
    expect(issues({ APP_URL: 'http://localhost:3001' })).toEqual([]);
    expect(issues({ APP_URL: 'http://app.example.com' })).toEqual([
      'WEBAUTHN_ORIGINS',
    ]);
  });

  it('rejects an origin with a path', () => {
    expect(
      issues({
        APP_URL: 'https://example.com',
        WEBAUTHN_ORIGINS: 'https://example.com/app',
      }),
    ).toEqual(['WEBAUTHN_ORIGINS']);
  });
});
