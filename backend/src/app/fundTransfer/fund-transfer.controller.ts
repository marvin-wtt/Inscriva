import httpStatus from 'http-status';
import type { Request, Response } from 'express';
import { inject, injectable } from 'inversify';
import { BaseController } from '#core/base/BaseController';
import { RealtimeService } from '#core/realtime/RealtimeService';
import { FundTransferService } from '#app/fundTransfer/fund-transfer.service';
import { FundTransferResource } from '#app/fundTransfer/fund-transfer.resource';
import validator from '#app/fundTransfer/fund-transfer.validation';

@injectable()
export class FundTransferController extends BaseController {
  constructor(
    @inject(FundTransferService)
    private readonly transferService: FundTransferService,
    @inject(RealtimeService)
    private readonly realtimeService: RealtimeService,
  ) {
    super();
  }

  async index(req: Request, res: Response) {
    await req.validate(validator.index);
    const event = req.modelOrFail('event');

    const transfers = await this.transferService.queryTransfers(event.id);

    res.resource(FundTransferResource.collection(transfers));
  }

  async show(req: Request, res: Response) {
    await req.validate(validator.show);

    res.resource(new FundTransferResource(req.modelOrFail('fundTransfer')));
  }

  async store(req: Request, res: Response) {
    const { body } = await req.validate(validator.store);
    const event = req.modelOrFail('event');

    const transfer = await this.transferService.createTransfer(
      event.id,
      { ...body, locale: body.locale ?? req.preferredLocale() },
      req.authUserId(),
      req.sessionId,
    );

    void this.realtimeService.emit(
      event.id,
      'fund_transfer',
      transfer.id,
      'created',
    );

    res.status(httpStatus.CREATED).resource(new FundTransferResource(transfer));
  }

  async update(req: Request, res: Response) {
    const { body } = await req.validate(validator.update);
    const transfer = req.modelOrFail('fundTransfer');

    const updated = await this.transferService.updateTransfer(
      transfer,
      body,
      req.sessionId,
    );

    void this.realtimeService.emit(
      updated.eventId,
      'fund_transfer',
      updated.id,
      'updated',
    );

    res.resource(new FundTransferResource(updated));
  }

  async destroy(req: Request, res: Response) {
    await req.validate(validator.destroy);
    const transfer = req.modelOrFail('fundTransfer');

    await this.transferService.deleteTransfer(transfer);

    void this.realtimeService.emit(
      transfer.eventId,
      'fund_transfer',
      transfer.id,
      'deleted',
    );

    res.status(httpStatus.NO_CONTENT).send();
  }
}
