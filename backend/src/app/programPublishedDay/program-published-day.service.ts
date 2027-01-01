import { injectable } from 'inversify';
import { models, ormTransaction } from '#core/database/orm.client';

@injectable()
export class ProgramPublishedDayService {
  async listPublishedDays(eventId: string) {
    return models()
      .ProgramPublishedDay.where({ eventId })
      .orderBy((day) => day.date.asc())
      .all();
  }

  async getPublishedDay(eventId: string, date: string) {
    return models().ProgramPublishedDay.where({ eventId, date }).first();
  }

  async publishDay(eventId: string, date: string, plan: 'a' | 'b' | 'both') {
    return models().ProgramPublishedDay.upsert({
      create: { eventId, date, plan },
      update: { plan },
      conflictOn: ['eventId', 'date'],
    });
  }

  /** Publishes every date in `dates` under the same `plan`, atomically. */
  async publishAllDays(
    eventId: string,
    dates: string[],
    plan: 'a' | 'b' | 'both',
  ) {
    return ormTransaction(async () => {
      const days = [];
      for (const date of dates) {
        days.push(await this.publishDay(eventId, date, plan));
      }
      return days;
    });
  }

  /**
   * Idempotent: unpublishing an already-unpublished day is a no-op, returning
   * `null` rather than throwing — the caller only needs the deleted row's id
   * (for the realtime emit) when there was one to delete.
   */
  async unpublishDay(eventId: string, date: string): Promise<string | null> {
    const deleted = await models()
      .ProgramPublishedDay.where({ eventId, date })
      .deleteFirst();

    return deleted?.id ?? null;
  }
}
