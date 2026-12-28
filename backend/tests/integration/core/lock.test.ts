import { describe, expect, it } from 'vitest';
import { lockUntilCommit } from '#core/database/lock';
import { transactional } from '#core/database/transaction';
import {
  EventFactory,
  RegistrationFactory,
} from '../../../prisma/factories/index.js';
import prisma from '../utils/prisma.js';
import { wait } from '../utils/wait.js';

describe('lockUntilCommit', () => {
  it('should keep only the later of two lists replaced at once', async () => {
    const event = await EventFactory.create();
    const [from, ...others] = await Promise.all(
      Array.from({ length: 4 }, () =>
        RegistrationFactory.create({ event: { connect: { id: event.id } } }),
      ),
    );
    const replaceWith = (partners: string[], holdMs = 0) =>
      transactional(prisma, async (tx) => {
        await lockUntilCommit(tx, `lock-test:${from.id}`);
        await tx.roommatePreference.deleteMany({
          where: { fromRegistrationId: from.id },
        });
        await tx.roommatePreference.createMany({
          data: partners.map((toRegistrationId) => ({
            eventId: event.id,
            fromRegistrationId: from.id,
            toRegistrationId,
          })),
        });
        await wait(holdMs);
      });
    // Something to delete, so that without the lock the second delete would
    // wait on this row and miss the ones the first inserted.
    await replaceWith([others[0].id]);

    const first = replaceWith([others[1].id], 300);
    await wait(100);
    await Promise.all([first, replaceWith([others[2].id])]);

    const stored = await prisma.roommatePreference.findMany({
      where: { fromRegistrationId: from.id },
    });
    expect(stored.map((row) => row.toRegistrationId)).toEqual([others[2].id]);
  });
});
