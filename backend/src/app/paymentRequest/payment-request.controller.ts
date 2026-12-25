import httpStatus from 'http-status';
import type { Request, Response } from 'express';
import { inject, injectable } from 'inversify';
import { BaseController } from '#core/base/BaseController';
import ApiError from '#core/router/ApiError';
import { RealtimeService } from '#core/realtime/RealtimeService';
import { PaymentRequestService } from '#app/paymentRequest/payment-request.service';
import validator from '#app/paymentRequest/payment-request.validation';

@injectable()
export class PaymentRequestController extends BaseController {
  constructor(
    @inject(PaymentRequestService)
    private readonly paymentRequestService: PaymentRequestService,
    @inject(RealtimeService)
    private readonly realtimeService: RealtimeService,
  ) {
    super();
  }

  async showCollection(req: Request, res: Response) {
    await req.validate(validator.showCollection);
    const event = req.modelOrFail('event');

    res.json({
      data: await this.paymentRequestService.getCollection(event),
    });
  }

  async updateCollection(req: Request, res: Response) {
    const { body } = await req.validate(validator.updateCollection);
    const event = req.modelOrFail('event');

    await this.paymentRequestService.updateSettings(event.id, body);

    res.json({
      data: await this.paymentRequestService.getCollection(event),
    });
  }

  /** Public: the link's token is all it takes, and it shows only its payment. */
  async showPaymentPage(req: Request, res: Response) {
    const {
      params: { token },
    } = await req.validate(validator.showPaymentPage);
    const page = await this.paymentRequestService.getPaymentPage(token);
    if (!page) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Payment link not found');
    }

    res.set('Cache-Control', 'no-store').json({ data: page });
  }

  async store(req: Request, res: Response) {
    const { body } = await req.validate(validator.store);
    const event = req.modelOrFail('event');

    const result = await this.paymentRequestService.requestPayment(
      event,
      body,
      req.authUserId(),
    );

    for (const registrationId of result.requested) {
      this.emit(event.id, registrationId);
    }
    res.status(httpStatus.CREATED).json({ data: result });
  }

  async remind(req: Request, res: Response) {
    const {
      params: { registrationId },
    } = await req.validate(validator.remind);
    const event = req.modelOrFail('event');

    await this.paymentRequestService.sendReminder(event, registrationId);

    this.emit(event.id, registrationId);
    res.status(httpStatus.NO_CONTENT).send();
  }

  async resend(req: Request, res: Response) {
    const {
      params: { registrationId },
    } = await req.validate(validator.resend);
    const event = req.modelOrFail('event');

    await this.paymentRequestService.resendCurrent(event, registrationId);

    this.emit(event.id, registrationId);
    res.status(httpStatus.NO_CONTENT).send();
  }

  /** Kept out of the fees, which more roles read: the link needs no account. */
  async showLink(req: Request, res: Response) {
    const {
      params: { registrationId },
    } = await req.validate(validator.showLink);
    const event = req.modelOrFail('event');

    const url = await this.paymentRequestService.getPaymentLink(
      event,
      registrationId,
    );

    res.set('Cache-Control', 'no-store').json({ data: { url } });
  }

  async updateDueDate(req: Request, res: Response) {
    const {
      params: { registrationId },
      body: { dueOn },
    } = await req.validate(validator.updateDueDate);
    const event = req.modelOrFail('event');

    await this.paymentRequestService.changeDueDate(
      event,
      registrationId,
      dueOn,
    );

    this.emit(event.id, registrationId);
    res.status(httpStatus.NO_CONTENT).send();
  }

  private emit(eventId: string, registrationId: string) {
    void this.realtimeService.emit(
      eventId,
      'registration_fee',
      registrationId,
      'updated',
    );
  }
}
