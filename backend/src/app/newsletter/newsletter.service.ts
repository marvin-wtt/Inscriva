import { isPast, pageOf } from '#core/database/cursor';
import { orEarliest, sortable } from '#core/database/expressions';
import { containing } from '#core/database/like';
import { optionalFilters } from '@prisma/orm-postgres/orm-client';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import { injectable } from 'inversify';
import { endAdminAccessTo } from '#core/permission/admin-access';

// `NewsletterResource` shows the owning organization, so every read loads it.
const newsletters = () => models().Newsletter.include('organization');

type SortField = 'name' | 'createdAt' | 'updatedAt';

@injectable()
export class NewsletterService {
  async getNewsletterById(id: string) {
    return newsletters().first({ id });
  }

  async queryNewsletters(
    filter: { name?: string; organizationId?: string } = {},
    options: {
      limit?: number;
      cursor?: string;
      sortBy?: SortField;
      sortType?: 'asc' | 'desc';
    } = {},
  ) {
    const limit = options.limit ?? 25;
    const sortBy = options.sortBy ?? 'createdAt';
    const sortType = options.sortType ?? 'desc';

    const { name, organizationId } = filter;
    const matching = newsletters()
      .with(optionalFilters({ organizationId }))
      .with((q) => name && q.where((row) => row.name.ilike(containing(name))));

    const cursor =
      options.cursor === undefined
        ? undefined
        : await models().Newsletter.first({ id: options.cursor });
    if (cursor === null) {
      return { newsletters: [], nextCursor: null, limit, total: undefined };
    }

    const sort = sortBy === 'updatedAt' ? orEarliest : sortable;
    const items = await matching
      .with(
        (q) =>
          cursor &&
          q.where((row, { fns }) =>
            isPast(
              fns.raw,
              { value: sort(fns.raw, row[sortBy]), id: row.id },
              { value: cursor[sortBy], id: cursor.id },
              sortType,
            ),
          ),
      )
      .orderBy([
        (row, { fns }) => sort(fns.raw, row[sortBy])[sortType](),
        (row) => row.id[sortType](),
      ])
      .limit(limit + 1)
      .all();

    const { page, nextCursor } = pageOf(items, limit);
    const total = cursor
      ? undefined
      : (await matching.aggregate((row) => ({ count: row.count() }))).count;

    return { newsletters: page, nextCursor, limit, total };
  }

  async getNewslettersByUserId(userId: string) {
    return newsletters()
      .where((newsletter) => newsletter.managers.some({ userId }))
      .orderBy((newsletter) => newsletter.createdAt.desc())
      .all();
  }

  async createNewsletter(
    userId: string,
    data: {
      organizationId: string;
      name: string;
      description?: string | null;
      replyTo?: string | null;
    },
  ) {
    return newsletters().create({
      ...data,
      managers: (managers) => managers.create([{ userId, role: 'OWNER' }]),
    });
  }

  async updateNewsletter(
    id: string,
    data: {
      name?: string;
      description?: string | null;
      replyTo?: string | null;
      publicSignup?: boolean;
    },
  ) {
    return found(await newsletters().where({ id }).updateFirst(data));
  }

  async moveNewsletterToOrganization(id: string, organizationId: string) {
    return found(
      await newsletters().where({ id }).updateFirst({ organizationId }),
    );
  }

  async deleteNewsletter(id: string) {
    await ormTransaction(async () => {
      found(await models().Newsletter.where({ id }).deleteFirst());
      await endAdminAccessTo('newsletter', id);
    });
  }
}
