import { vi } from 'vitest';

const TERMINALS = [
  'all',
  'first',
  'create',
  'createAndCount',
  'updateFirst',
  'updateAndCount',
  'deleteFirst',
  'deleteAndCount',
  'upsert',
  'aggregate',
] as const;

type ModelMock = Record<
  (typeof TERMINALS)[number] | 'where',
  ReturnType<typeof vi.fn>
>;

/**
 * A Prisma 8 model whose chain (`where`, `include`, …) returns itself, so a test
 * sets and checks only what the query ends in. `where` can be checked too.
 */
export function modelMock(): ModelMock {
  const mocks = Object.fromEntries(
    TERMINALS.map((name) => [name, vi.fn()]),
  ) as ModelMock;
  const model: ModelMock = new Proxy(mocks, {
    get: (target, name: keyof ModelMock) => target[name] ?? (() => model),
  });
  mocks.where = vi.fn(() => model);

  return model;
}
