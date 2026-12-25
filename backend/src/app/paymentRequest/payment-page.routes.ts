import { inject, injectable } from 'inversify';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { controller } from '#core/router/bindController';
import { PaymentRequestController } from '#app/paymentRequest/payment-request.controller';

/**
 * The page behind a payment link. A provider's checkout (phase 4) starts from
 * here too, on a click: mails link to the page, never to a checkout.
 */
@injectable()
export class PaymentPageRouter extends ModuleRouter {
  constructor(
    @inject(PaymentRequestController)
    private readonly paymentRequestController: PaymentRequestController,
  ) {
    super(false);
  }

  protected registerBindings() {
    // The token identifies the request; no model bindings needed.
  }

  protected defineRoutes() {
    this.router.get(
      '/:token',
      controller(this.paymentRequestController, 'showPaymentPage'),
    );
  }
}
