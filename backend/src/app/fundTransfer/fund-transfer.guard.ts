import type { Request } from 'express';
import httpStatus from 'http-status';
import type { GuardFn } from '#core/guard';
import ApiError from '#core/router/ApiError';
import { resolve } from '#core/ioc/container';
import { EventService } from '#app/event/event.service';
import { FundTransferService } from '#app/fundTransfer/fund-transfer.service';
import { hasEventPermission } from '#app/event/event.guard';

/** A transfer's documents are visible to whoever may see it. */
export const fundTransferFileGuard = async (req: Request): Promise<GuardFn> => {
  const file = req.modelOrFail('file');
  if (!file.fundTransferId) {
    throw new ApiError(
      httpStatus.INTERNAL_SERVER_ERROR,
      'Invalid file guard handler',
    );
  }

  const transfer = await resolve(FundTransferService).findTransfer(
    file.fundTransferId,
  );
  if (!transfer) {
    throw new ApiError(
      httpStatus.INTERNAL_SERVER_ERROR,
      'Transfer related to file not found',
    );
  }

  const event = await resolve(EventService).getEventById(transfer.eventId);
  req.setModelOrFail('event', event);
  req.setModel('fundTransfer', transfer);

  return hasEventPermission('event.expenses.view');
};
