import { injectable } from 'inversify';
import type { FeaturePause, User } from '#generated/prisma/client.js';
import { models } from '#core/database/orm.client';
import logger from '#core/logger';
import {
  isPausableFeature,
  type PausableFeature,
} from '@inscriva/common/feature-pause';
import type { Translatable } from '@inscriva/common/entities';

export type FeaturePauseWithUser = Omit<FeaturePause, 'feature'> & {
  feature: PausableFeature;
  pausedBy: Pick<User, 'id' | 'name'> | null;
};

/**
 * How long an instance trusts its last read. A pause written on another
 * instance takes effect here within this time; a kill switch can wait that
 * long, and the gated routes don't each pay a query.
 */
const CACHE_TTL_MS = 10_000;

const pauses = () =>
  models().FeaturePause.include('pausedBy', (user) =>
    user.select('id', 'name'),
  );

@injectable()
export class FeaturePauseService {
  private cache: { pauses: FeaturePauseWithUser[]; expiresAt: number } | null =
    null;
  // Bumped by every invalidation. A read that started before one may hold the
  // state from before a pause or resume, so it must not be cached.
  private generation = 0;

  /** Every paused feature; rows for features no longer in common are left out. */
  async paused(): Promise<FeaturePauseWithUser[]> {
    if (this.cache && this.cache.expiresAt > Date.now()) {
      return this.cache.pauses;
    }

    const generation = this.generation;
    const rows = await pauses()
      .orderBy((pause) => pause.pausedAt.asc())
      .all();
    const paused = rows.flatMap(({ feature, ...row }) =>
      isPausableFeature(feature) ? [{ ...row, feature }] : [],
    );

    if (generation === this.generation) {
      this.cache = { pauses: paused, expiresAt: Date.now() + CACHE_TTL_MS };
    }

    return paused;
  }

  async isPaused(feature: PausableFeature): Promise<boolean> {
    const paused = await this.paused();

    return paused.some((pause) => pause.feature === feature);
  }

  /** Pauses the feature, or edits the note of a pause already in place. */
  async pause(
    feature: PausableFeature,
    note: Translatable | null,
    userId: string,
  ): Promise<FeaturePauseWithUser> {
    const pause = await pauses().upsert({
      create: { feature, note, pausedByUserId: userId },
      update: { note },
    });
    this.invalidate();

    logger.info({ feature }, `Feature "${feature}" paused`);

    return { ...pause, feature };
  }

  async resume(feature: PausableFeature): Promise<void> {
    const count = await models()
      .FeaturePause.where({ feature })
      .deleteAndCount();
    this.invalidate();

    if (count > 0) {
      logger.info({ feature }, `Feature "${feature}" resumed`);
    }
  }

  /** Forgets the last read, so the next check reads the table again. */
  invalidate(): void {
    this.cache = null;
    this.generation++;
  }
}
