import httpStatus from 'http-status';
import type { Request, Response } from 'express';
import { inject, injectable } from 'inversify';
import { BaseController } from '#core/base/BaseController';
import { RealtimeService } from '#core/realtime/RealtimeService';
import { FinanceFundService } from '#app/financeFund/finance-fund.service';
import { FinanceFundResource } from '#app/financeFund/finance-fund.resource';
import validator from '#app/financeFund/finance-fund.validation';

@injectable()
export class FinanceFundController extends BaseController {
  constructor(
    @inject(FinanceFundService)
    private readonly fundService: FinanceFundService,
    @inject(RealtimeService)
    private readonly realtimeService: RealtimeService,
  ) {
    super();
  }

  async index(req: Request, res: Response) {
    await req.validate(validator.index);
    const event = req.modelOrFail('event');

    const funds = await this.fundService.queryFunds(event.id);

    res.resource(FinanceFundResource.collection(funds));
  }

  async store(req: Request, res: Response) {
    const { body } = await req.validate(validator.store);
    const event = req.modelOrFail('event');

    const fund = await this.fundService.createFund(event.id, body);

    void this.realtimeService.emit(
      event.id,
      'finance_fund',
      fund.id,
      'created',
    );

    res.status(httpStatus.CREATED).resource(new FinanceFundResource(fund));
  }

  async update(req: Request, res: Response) {
    const { body } = await req.validate(validator.update);
    const fund = req.modelOrFail('financeFund');

    const updated = await this.fundService.updateFund(fund, body);

    // Archiving can move fee defaults, which the list carries no trace of.
    void this.realtimeService.emitInvalidation(updated.eventId, 'finance_fund');

    res.resource(new FinanceFundResource(updated));
  }

  async order(req: Request, res: Response) {
    const { body } = await req.validate(validator.order);
    const event = req.modelOrFail('event');

    const funds = await this.fundService.reorderFunds(event.id, body.ids);

    void this.realtimeService.emitInvalidation(event.id, 'finance_fund');

    res.resource(FinanceFundResource.collection(funds));
  }

  async destroy(req: Request, res: Response) {
    await req.validate(validator.destroy);
    const fund = req.modelOrFail('financeFund');

    await this.fundService.deleteFund(fund);

    void this.realtimeService.emitInvalidation(fund.eventId, 'finance_fund');

    res.status(httpStatus.NO_CONTENT).send();
  }

  async feeFunds(req: Request, res: Response) {
    await req.validate(validator.feeFunds);
    const event = req.modelOrFail('event');

    res.json({ data: await this.fundService.getFeeFunds(event.id) });
  }

  async updateFeeFunds(req: Request, res: Response) {
    const { body } = await req.validate(validator.updateFeeFunds);
    const event = req.modelOrFail('event');

    const feeFunds = await this.fundService.updateFeeFunds(
      event.id,
      event.countries,
      body.feeFunds,
    );

    void this.realtimeService.emitInvalidation(event.id, 'finance_fund');

    res.json({ data: feeFunds });
  }
}
