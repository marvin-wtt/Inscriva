import { inject, injectable } from 'inversify';
import { auth } from '#core/auth/auth.middleware';
import { and, guard } from '#core/guard';
import { ModuleRouter } from '#core/router/ModuleRouter';
import { controller } from '#core/router/bindController';
import {
  eventOrganizationVerified,
  hasEventPermission,
} from '#app/event/event.guard';
import { PaymentRequestController } from '#app/paymentRequest/payment-request.controller';

@injectable()
export class PaymentRequestRouter extends ModuleRouter {
  constructor(
    @inject(PaymentRequestController)
    private readonly paymentRequestController: PaymentRequestController,
  ) {
    super();
  }

  protected registerBindings() {
    // Every route acts on the event bound by the parent router.
  }

  protected defineRoutes() {
    const action = (name: keyof PaymentRequestController) =>
      controller(this.paymentRequestController, name);
    // Mails a registrant: gated like every outward-facing action.
    const mayRequest = guard(
      and(
        hasEventPermission('event.payments.request'),
        eventOrganizationVerified,
      ),
    );

    this.router.use(auth());

    this.router.get(
      '/collection',
      guard(hasEventPermission('event.payments.view')),
      action('showCollection'),
    );
    this.router.patch(
      '/collection',
      guard(hasEventPermission('event.payments.request')),
      action('updateCollection'),
    );
    this.router.post('/', mayRequest, action('store'));
    this.router.post(
      '/registrations/:registrationId/reminders',
      mayRequest,
      action('remind'),
    );
    this.router.post(
      '/registrations/:registrationId/resend',
      mayRequest,
      action('resend'),
    );
    this.router.get(
      '/registrations/:registrationId/link',
      mayRequest,
      action('showLink'),
    );
    this.router.put(
      '/registrations/:registrationId/due-date',
      guard(hasEventPermission('event.payments.request')),
      action('updateDueDate'),
    );
  }
}
