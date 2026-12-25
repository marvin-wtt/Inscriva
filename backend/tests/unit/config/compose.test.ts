import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { EnvSchema } from '#config/schemas/index';

// Settings deliberately left out of the production stack.
const NOT_PASSED = new Set([
  'RATE_LIMIT_DISABLED', // only for e2e tests
  'STATIC_DIR', // fixed by the image
]);

function settingsOf(schema: z.core.$ZodType): string[] {
  if (schema instanceof z.ZodReadonly) {
    return settingsOf(schema.def.innerType);
  }
  if (schema instanceof z.ZodPipe) {
    // `z.preprocess` is a pipe from a transform
    const { in: input, out } = schema.def;
    return settingsOf(input instanceof z.ZodTransform ? out : input);
  }
  if (schema instanceof z.ZodIntersection) {
    return [...settingsOf(schema.def.left), ...settingsOf(schema.def.right)];
  }
  if (schema instanceof z.ZodUnion) {
    return schema.def.options.flatMap(settingsOf);
  }
  if (schema instanceof z.ZodObject) {
    return Object.keys(schema.shape);
  }
  throw new Error(`Unexpected schema type: ${schema._zod.def.type}`);
}

describe('compose.yaml', () => {
  it('passes every setting to the app', () => {
    const compose = readFileSync(
      new URL('../../../../compose.yaml', import.meta.url),
      'utf8',
    );
    const app = compose.slice(compose.indexOf('\n  app:'));
    const passed = new Set(
      [...app.matchAll(/^ {6}([A-Z][A-Z0-9_]*):/gm)].map((match) => match[1]),
    );

    const settings = settingsOf(EnvSchema);
    expect(settings).toContain('DATABASE_URL');
    expect(
      settings.filter((name) => !passed.has(name) && !NOT_PASSED.has(name)),
    ).toEqual([]);
  });
});
