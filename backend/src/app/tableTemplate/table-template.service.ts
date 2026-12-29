import { BaseService } from '#core/base/BaseService';
import type { PrismaTransaction } from '#core/database/transaction';
import type { Prisma } from '#generated/prisma/client';
import type { TableColumnTemplate } from '@inscriva/common/entities';
import { injectable } from 'inversify';

@injectable()
export class TableTemplateService extends BaseService {
  async getTemplateById(eventId: string, id: string) {
    return this.prisma.tableTemplate.findFirst({
      where: { id, eventId },
    });
  }

  async queryTemplates(eventId: string) {
    return this.prisma.tableTemplate.findMany({
      where: { eventId },
      orderBy: { id: 'asc' },
    });
  }

  async createTemplate(eventId: string, data: Record<string, unknown>) {
    return this.prisma.tableTemplate.create({
      data: {
        data,
        eventId,
      },
    });
  }

  async updateTemplateById(templateId: string, data: Record<string, unknown>) {
    return this.prisma.tableTemplate.update({
      where: { id: templateId },
      data: {
        data,
      },
    });
  }

  async deleteTemplateById(templateId: string) {
    await this.prisma.tableTemplate.delete({ where: { id: templateId } });
  }

  /** Takes the columns reading `path`, now gone, out of the event's templates. */
  async removeColumns(
    tx: PrismaTransaction,
    eventId: string,
    path: string,
  ): Promise<void> {
    await this.mapColumns(tx, eventId, path, () => null);
  }

  /** Points the columns reading `from` to the path its data moved to. */
  async moveColumns(
    tx: PrismaTransaction,
    eventId: string,
    from: string,
    to: string,
  ): Promise<void> {
    await this.mapColumns(tx, eventId, from, (column) => ({
      ...column,
      field: to,
    }));
  }

  /** Replaces every column reading `path`; null drops it, and a sort by it. */
  private async mapColumns(
    tx: PrismaTransaction,
    eventId: string,
    path: string,
    replace: (column: TableColumnTemplate) => TableColumnTemplate | null,
  ): Promise<void> {
    const templates = await tx.tableTemplate.findMany({ where: { eventId } });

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

      await tx.tableTemplate.update({
        where: { id },
        data: {
          data: {
            ...data,
            columns: next,
            sortBy: sorts(data.sortBy) ? data.sortBy : null,
          } as unknown as Prisma.InputJsonObject,
        },
      });
    }
  }
}
