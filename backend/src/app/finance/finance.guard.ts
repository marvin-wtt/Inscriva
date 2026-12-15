import httpStatus from 'http-status';
import { type GuardFn, or } from '#core/guard';
import ApiError from '#core/router/ApiError';
import { resolve } from '#core/ioc/container';
import { FinanceService } from '#app/finance/finance.service';
import { hasEventPermission } from '#app/event/event.guard';

/** Everyone who works with finances at all: recording or reviewing. */
export const financeMember: GuardFn = or(
  hasEventPermission('event.expenses.create'),
  hasEventPermission('event.expenses.view'),
);

/**
 * Locked books match what was handed in: nothing that makes up the figures
 * changes, for any role, until someone unlocks them.
 */
export const financesUnlocked: GuardFn = async (req) => {
  const event = req.modelOrFail('event');
  if (await resolve(FinanceService).isLocked(event.id)) {
    throw new ApiError(httpStatus.CONFLICT, 'The finances are locked.', {
      code: 'FINANCES_LOCKED',
    });
  }

  return true;
};
