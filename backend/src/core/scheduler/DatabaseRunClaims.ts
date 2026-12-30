import { injectable } from 'inversify';
import { isUniqueViolation } from '#core/database/errors';
import { models } from '#core/database/orm.client';
import { RunClaims } from '#core/scheduler/RunClaims';

const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

/** Claims a tick by inserting its row; the primary key admits one per tick. */
@injectable()
export class DatabaseRunClaims extends RunClaims {
  async claim(name: string, tick: Date): Promise<boolean> {
    try {
      await models().ScheduledJobRun.create({ name, runAt: tick });
    } catch (error) {
      if (isUniqueViolation(error)) {
        return false;
      }
      throw error;
    }

    const cutoff = new Date(tick.getTime() - RETENTION_MS);
    await models()
      .ScheduledJobRun.where({ name })
      .where((run) => run.runAt.lt(cutoff))
      .deleteAndCount();

    return true;
  }
}
