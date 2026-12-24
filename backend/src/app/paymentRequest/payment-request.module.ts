import type { AppModule, AppRouter, BindOptions } from '#core/base/AppModule';
import type { JobScheduler } from '#core/scheduler/JobScheduler';
import type { ScopedPermissions } from '@inscriva/common/permissions';
import { resolve } from '#core/ioc/container';
import { PaymentPageRouter } from '#app/paymentRequest/payment-page.routes';
import { PaymentOptionResolver } from '#app/paymentRequest/payment-options';
import { PaymentRequestService } from '#app/paymentRequest/payment-request.service';
import { PaymentRequestController } from '#app/paymentRequest/payment-request.controller';
import { PaymentRequestRouter } from '#app/paymentRequest/payment-request.routes';

/**
 * Asking registrations to pay and reminding them (architecture/payment-requests.md).
 * Apart from `payment`, which owns the ledger: a request is a mail about the
 * balance, not a record in it.
 */
export class PaymentRequestModule implements AppModule {
  bindContainers(options: BindOptions) {
    options.bind(PaymentOptionResolver).toSelf().inSingletonScope();
    options.bind(PaymentRequestService).toSelf().inSingletonScope();
    options.bind(PaymentRequestController).toSelf().inSingletonScope();
    options.bind(PaymentRequestRouter).toSelf().inSingletonScope();
    options.bind(PaymentPageRouter).toSelf().inSingletonScope();
  }

  registerApiRoutes(router: AppRouter): void {
    router.useRouter(
      '/events/:eventId/payment-requests',
      resolve(PaymentRequestRouter),
    );
    router.useRouter('/payment-pages', resolve(PaymentPageRouter));
  }

  registerJobs(scheduler: JobScheduler): void {
    // Hourly, so each event's time zone reaches its reminder hours.
    scheduler.schedule('payment-reminders', '10 * * * *', async () => {
      await resolve(PaymentRequestService).sendDueReminders();
    });
  }

  registerPermissions(): ScopedPermissions {
    // Event-scoped only, like the other payment permissions: mailing about a
    // payment stays within what the treasurer already sees.
    return {
      event: {
        DIRECTOR: ['event.payments.request'],
        TREASURER: ['event.payments.request'],
      },
    };
  }
}
