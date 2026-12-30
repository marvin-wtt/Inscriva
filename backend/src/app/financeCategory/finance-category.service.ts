import type {
  FinanceCategory,
  FinanceCategoryKind,
} from '#generated/prisma/client';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import { inject, injectable } from 'inversify';
import { AuditService } from '#app/audit/audit.service';
import { financeCategoryAuditPolicy } from '#app/financeCategory/finance-category.audit';
import { defaultFinanceCategoriesForCountries } from '#app/financeCategory/finance-category.defaults';
import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import { ulid } from '#utils/ulid';

import type { Translatable } from '@inscriva/common/entities';

export type FinanceCategoryWithCount = FinanceCategory & {
  expenses: number;
  incomes: number;
};

/** With how many records are filed under each. */
const categories = () =>
  models()
    .FinanceCategory.include('expenses', (rows) => rows.count())
    .include('incomes', (rows) => rows.count());

/** Expenses or income filed under it: then it can't go or become a group. */
function inUse(category: { expenses: number; incomes: number }) {
  return category.expenses + category.incomes > 0;
}

/** What a new event's category rows are built from; ids are fresh. */
export type FinanceCategorySeed = (Pick<
  FinanceCategory,
  'id' | 'parentId' | 'kind' | 'name' | 'position'
> &
  Partial<Pick<FinanceCategory, 'caption'>>)[];

@injectable()
export class FinanceCategoryService {
  constructor(@inject(AuditService) private readonly audit: AuditService) {}

  async getCategoryById(eventId: string, id: string) {
    return categories().where({ id, eventId }).first();
  }

  async queryCategories(eventId: string, kind: FinanceCategoryKind) {
    return categories()
      .where({ eventId, kind })
      .orderBy([
        (category) => category.position.asc(),
        (category) => category.id.asc(),
      ])
      .all();
  }

  async createCategory(
    eventId: string,
    data: {
      kind?: FinanceCategoryKind;
      parentId?: string | null;
      name: Translatable;
      caption?: Translatable | null;
      position?: number;
    },
  ) {
    return ormTransaction(async () => {
      const kind = data.kind ?? 'EXPENSE';
      const parentId = data.parentId ?? null;
      if (parentId) {
        await this.assertGroupable(eventId, parentId, kind);
      }

      const position =
        data.position ??
        (
          await models()
            .FinanceCategory.where({ eventId, kind, parentId })
            .aggregate((row) => ({ count: row.count() }))
        ).count;

      const category = await categories().create({
        eventId,
        kind,
        parentId,
        name: data.name,
        caption: data.caption ?? null,
        position,
      });

      await this.audit.created(financeCategoryAuditPolicy, category);

      return category;
    });
  }

  async updateCategory(
    category: FinanceCategory,
    data: {
      name?: Translatable | undefined;
      caption?: Translatable | null | undefined;
      archived?: boolean | undefined;
    },
  ) {
    return ormTransaction(async () => {
      const archivedAt =
        data.archived === undefined
          ? undefined
          : data.archived
            ? (category.archivedAt ?? new Date())
            : null;

      const after = found(
        await categories().where({ id: category.id }).updateFirst({
          name: data.name,
          caption: data.caption,
          archivedAt,
        }),
      );

      await this.audit.updated(financeCategoryAuditPolicy, category, after);

      return after;
    });
  }

  /** Only unused categories go; a used one is archived instead. */
  async deleteCategory(category: FinanceCategoryWithCount) {
    if (inUse(category)) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'A category in use can only be archived.',
        { code: 'FINANCE_CATEGORY_IN_USE' },
      );
    }

    const child = await models()
      .FinanceCategory.select('id')
      .where({ parentId: category.id })
      .first();
    if (child) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'Move or delete the categories of this group first.',
        { code: 'FINANCE_CATEGORY_HAS_CHILDREN' },
      );
    }

    await ormTransaction(async () => {
      found(
        await models().FinanceCategory.where({ id: category.id }).deleteFirst(),
      );
      await this.audit.deleted(financeCategoryAuditPolicy, category);
    });
  }

  /**
   * Applies one kind's reordered tree in one go. The tree keeps one level of
   * grouping: a parent is a top-level category of the same kind, has no
   * records, and a category with children stays at the top.
   */
  async reorderCategories(
    eventId: string,
    kind: FinanceCategoryKind,
    items: { id: string; parentId: string | null; position: number }[],
  ) {
    const current = await this.queryCategories(eventId, kind);
    const byId = new Map<string, FinanceCategoryWithCount>(
      current.map((category) => [category.id, category]),
    );
    const next = new Map<string, string | null>(
      current.map((c) => [c.id, c.parentId]),
    );

    for (const item of items) {
      if (!byId.has(item.id)) {
        throw this.invalidTree('Unknown category.');
      }
      next.set(item.id, item.parentId);
    }

    for (const [id, parentId] of next) {
      if (parentId === null) {
        continue;
      }
      const parent = byId.get(parentId);
      // Another kind's group is unknown here, as it is to createCategory.
      if (!parent || parentId === id) {
        throw this.invalidTree('Unknown parent category.');
      }
      if (next.get(parentId) !== null) {
        throw this.invalidTree(
          'Categories can only be grouped one level deep.',
        );
      }
      if (inUse(parent)) {
        throw this.invalidTree(
          'A category with records cannot become a group.',
        );
      }
    }

    return ormTransaction(async () => {
      for (const item of items) {
        const before = byId.get(item.id);
        if (
          before?.parentId === item.parentId &&
          before.position === item.position
        ) {
          continue;
        }

        const after = found(
          await models()
            .FinanceCategory.where({ id: item.id })
            .updateFirst({ parentId: item.parentId, position: item.position }),
        );
        if (before?.parentId !== item.parentId) {
          await this.audit.updated(financeCategoryAuditPolicy, before, after);
        }
      }

      return this.queryCategories(eventId, kind);
    });
  }

  /** A leaf of the event, of the record's kind, that may receive a new one. */
  async assertAssignable(
    eventId: string,
    categoryId: string,
    kind: FinanceCategoryKind,
    options: { allowArchived?: boolean } = {},
  ) {
    const category = await models()
      .FinanceCategory.where({ id: categoryId, eventId, kind })
      .include('children', (rows) => rows.count())
      .first();

    if (!category) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Unknown category.', {
        code: 'FINANCE_CATEGORY_INVALID',
      });
    }
    if (category.children > 0) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        'Records belong to a category, not to its group.',
        { code: 'FINANCE_CATEGORY_INVALID' },
      );
    }
    if (category.archivedAt && !options.allowArchived) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'This category is archived.', {
        code: 'FINANCE_CATEGORY_ARCHIVED',
      });
    }
  }

  /** The defaults in the event's languages, for a new event without a reference. */
  defaultCategories(countries: readonly string[]): FinanceCategorySeed {
    return (['EXPENSE', 'INCOME'] as const).flatMap((kind) =>
      defaultFinanceCategoriesForCountries(countries, kind).map((category) => ({
        id: ulid(),
        kind,
        parentId: null,
        name: category.name,
        position: category.position,
      })),
    );
  }

  /**
   * A reference event's categories with fresh ids, groups kept. Archived ones
   * are left behind: they were retired on purpose.
   */
  async cloneCategories(
    referenceEventId: string,
  ): Promise<FinanceCategorySeed> {
    const reference = await models()
      .FinanceCategory.where({ eventId: referenceEventId, archivedAt: null })
      .orderBy([
        (category) => category.position.asc(),
        (category) => category.id.asc(),
      ])
      .all();
    const ids = new Map<string, string>(reference.map((c) => [c.id, ulid()]));

    // Parents first, so the self-reference resolves within one createMany.
    return [...reference]
      .sort((a, b) => Number(a.parentId !== null) - Number(b.parentId !== null))
      .filter((c) => c.parentId === null || ids.has(c.parentId))
      .map((category) => ({
        id: ids.get(category.id) ?? ulid(),
        parentId: category.parentId
          ? (ids.get(category.parentId) ?? null)
          : null,
        kind: category.kind,
        name: category.name,
        caption: category.caption,
        position: category.position,
      }));
  }

  private async assertGroupable(
    eventId: string,
    parentId: string,
    kind: FinanceCategoryKind,
  ) {
    const parent = await categories()
      .where({ id: parentId, eventId, kind })
      .first();

    if (!parent) {
      throw this.invalidTree('Unknown parent category.');
    }
    if (parent.parentId !== null) {
      throw this.invalidTree('Categories can only be grouped one level deep.');
    }
    if (inUse(parent)) {
      throw this.invalidTree('A category with records cannot become a group.');
    }
  }

  private invalidTree(message: string) {
    return new ApiError(httpStatus.BAD_REQUEST, message, {
      code: 'FINANCE_CATEGORY_TREE_INVALID',
    });
  }
}
