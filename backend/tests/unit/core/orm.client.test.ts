import { EventEmitter } from 'node:events';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isPast, pageOf } from '#core/database/cursor';
import { orEarliest } from '#core/database/expressions';

// The real Prisma client on a connection that only records its statements.
const { query, connect } = vi.hoisted(() => ({
  query: vi.fn<(sql: string, values?: unknown[]) => void>(),
  connect: vi.fn(),
}));

vi.mock('@prisma/orm-target-postgres/driver/runtime', async (original) => {
  const driver =
    await original<
      typeof import('@prisma/orm-target-postgres/driver/runtime')
    >();

  return {
    ...driver,
    createPgPool: (...args: Parameters<typeof driver.createPgPool>) =>
      Object.assign(driver.createPgPool(...args), { connect }),
  };
});

const { models, ormTransaction } = await import('#core/database/orm.client');

interface Statement {
  text: string;
  values?: unknown[];
}

beforeEach(() => {
  query.mockReset();
  connect.mockResolvedValue(
    Object.assign(new EventEmitter(), {
      release: vi.fn(),
      query: async (statement: string | Statement, values?: unknown[]) => {
        const { text, ...rest } =
          typeof statement === 'string'
            ? { text: statement, values }
            : statement;
        await Promise.resolve();
        query(text, rest.values);
        return { rows: [], rowCount: 0 };
      },
    }),
  );
});

const statements = () => query.mock.calls.map(([sql]) => sql);

const deleteJob = () => models().Job.where({ id: 'job' }).deleteAndCount();

describe('ormTransaction', () => {
  it('commits', async () => {
    await ormTransaction(deleteJob);

    expect(statements()).toContain('COMMIT');
    // The pool's connections start with the settings Prisma needs.
    expect(statements().join()).not.toContain('set_config');
  });

  // PostgreSQL would answer the commit with a rollback, and no error.
  it('fails when a failed statement was ignored', async () => {
    query.mockImplementation((sql) => {
      if (sql.startsWith('DELETE')) {
        throw Object.assign(new Error('Refused'), { code: '23503' });
      }
    });

    await expect(
      ormTransaction(() => deleteJob().catch(() => 0)),
    ).rejects.toThrow('A failed statement was ignored in a transaction');
    expect(statements()).toContain('ROLLBACK');
    expect(statements()).not.toContain('COMMIT');
  });
});

describe('isPast', () => {
  it.each([
    { sortType: 'asc', operator: '>' },
    { sortType: 'desc', operator: '<' },
  ] as const)(
    'compares value and id together, $sortType',
    async ({ sortType, operator }) => {
      await models()
        .User.select('id')
        .where((user, { fns }) =>
          isPast(
            fns.raw,
            { value: orEarliest(fns.raw, user.lastSeen), id: user.id },
            { value: null, id: 'last' },
            sortType,
          ),
        )
        .all();

      const [sql, values] = query.mock.lastCall ?? [];
      expect(sql).toContain(`) ${operator} ($1,`.replace(',', ''));
      expect(values).toEqual(['-infinity', 'last']);
    },
  );
});

describe('pageOf', () => {
  const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('leaves out the extra row and continues behind the last one', () => {
    expect(pageOf(rows, 2)).toEqual({
      page: rows.slice(0, 2),
      nextCursor: 'b',
    });
  });

  it('has no cursor on the last page', () => {
    expect(pageOf(rows, 3)).toEqual({ page: rows, nextCursor: null });
    expect(pageOf([], 3)).toEqual({ page: [], nextCursor: null });
  });
});
