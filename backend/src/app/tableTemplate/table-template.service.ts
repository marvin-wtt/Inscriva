import { found } from '#core/database/found';
import { models } from '#core/database/orm.client';
import type { TableColumnTemplate } from '@inscriva/common/entities';
import { injectable } from 'inversify';

@injectable()
export class TableTemplateService {
  async getTemplateById(eventId: string, id: string) {
    return models().TableTemplate.where({ id, eventId }).first();
  }

  async queryTemplates(eventId: string) {
    return models()
      .TableTemplate.where({ eventId })
      .orderBy((template) => template.id.asc())
      .all();
  }

  async createTemplate(eventId: string, data: Record<string, unknown>) {
    return models().TableTemplate.create({ data, eventId });
  }

  async updateTemplateById(templateId: string, data: Record<string, unknown>) {
    return found(
      await models()
        .TableTemplate.where({ id: templateId })
        .updateFirst({ data }),
    );
  }

  async deleteTemplateById(templateId: string) {
    found(await models().TableTemplate.where({ id: templateId }).deleteFirst());
  }

  /** Takes the columns reading `path`, now gone, out of the event's templates. */
  async removeColumns(eventId: string, path: string): Promise<void> {
    await this.mapColumns(eventId, path, () => null);
  }

  /** Points the columns reading `from` to the path its data moved to. */
  async moveColumns(eventId: string, from: string, to: string): Promise<void> {
    await this.mapColumns(eventId, from, (column) => ({
      ...column,
      field: to,
    }));
  }

  /** Replaces every column reading `path`; null drops it, and a sort by it. */
  private async mapColumns(
    eventId: string,
    path: string,
    replace: (column: TableColumnTemplate) => TableColumnTemplate | null,
  ): Promise<void> {
    const templates = await models().TableTemplate.where({ eventId }).all();

    for (const { id, data } of templates) {
      const columns = (data.columns ?? []) as TableColumnTemplate[];
      if (!columns.some((column) => column.field === path)) {
        continue;
      }

      const next = columns.flatMap(
        (column) => (column.field === path ? replace(column) : column) ?? [],
      );
      const sorts = (name: unknown) =>
        next.some((column) => column.name === name);

      await models()
        .TableTemplate.where({ id })
        .updateAndCount({
          data: {
            ...data,
            columns: next,
            sortBy: sorts(data.sortBy) ? data.sortBy : null,
          },
        });
    }
  }
}
