import { type Request, type Response } from 'express';
import httpStatus from 'http-status';
import { BaseController } from '#core/base/BaseController';
import { inject } from 'inversify';
import { MessageDeliveryService } from '#app/messageDelivery/message-delivery.service';
import { MessageDeliveryResource } from '#app/messageDelivery/message-delivery.resource';
import validator from '#app/messageDelivery/message-delivery.validation';
import { MessageService } from '#app/message/message.service';
import { MessageTemplateService } from '#app/messageTemplate/message-template.service';
import {
  messageToRenderable,
  type RenderableMessage,
  templateToRenderable,
} from '#app/registration/messages/renderable-message';
import { RegistrationTemplateMessage } from '#app/registration/messages/template.mail';
import { PaymentRequestService } from '#app/paymentRequest/payment-request.service';
import { PaymentReminderMessage } from '#app/registration/messages/payment-reminder.mail';
import { PaymentRequestedMessage } from '#app/registration/messages/payment-requested.mail';
import { RealtimeService } from '#core/realtime/RealtimeService';
import ApiError from '#core/router/ApiError';

export class MessageDeliveryController extends BaseController {
  constructor(
    @inject(MessageDeliveryService)
    private readonly deliveryService: MessageDeliveryService,
    @inject(MessageService)
    private readonly messageService: MessageService,
    @inject(MessageTemplateService)
    private readonly messageTemplateService: MessageTemplateService,
    @inject(PaymentRequestService)
    private readonly paymentRequestService: PaymentRequestService,
    @inject(RealtimeService)
    private readonly realtimeService: RealtimeService,
  ) {
    super();
  }

  async indexForRegistration(req: Request, res: Response) {
    const registration = req.modelOrFail('registration');

    const deliveries = await this.deliveryService.getDeliveriesForRegistration(
      registration.id,
    );

    res.resource(MessageDeliveryResource.collection(deliveries));
  }

  /**
   * Renders the delivery's source again — the manual message or the automated
   * template — and sends it to the registration's *current* addresses, so a
   * corrected address after a bounce receives it. The stored copy can't be
   * replayed instead: its changed values are redacted.
   */
  async resend(req: Request, res: Response) {
    const {
      params: { deliveryId },
    } = await req.validate(validator.resend);
    const event = req.modelOrFail('event');
    const registration = req.modelOrFail('registration');

    const delivery = await this.deliveryService.getDeliveryForRegistration(
      registration.id,
      deliveryId,
    );
    if (!delivery) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Message not found');
    }

    const source = await this.loadSource(
      event.id,
      delivery.messageId,
      delivery.templateId,
    );
    if (!source) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'The message or template this email was sent from no longer exists',
      );
    }

    if (!registration.emails?.length) {
      throw new ApiError(
        httpStatus.UNPROCESSABLE_ENTITY,
        'Registration has no email address',
      );
    }

    // Mails about a request follow its rules: they say what is open by now, are
    // refused when nothing is, and a reminder counts.
    if (source.trigger === PaymentRequestedMessage.trigger) {
      await this.paymentRequestService.resendRequest(event, registration.id);
      this.emitFee(event.id, registration.id);
    } else if (source.trigger === PaymentReminderMessage.trigger) {
      await this.paymentRequestService.sendReminder(event, registration.id);
      this.emitFee(event.id, registration.id);
    } else {
      await RegistrationTemplateMessage.enqueueForAll(
        event,
        [registration],
        source.renderable,
        // The confirmations may say how to pay; a manual message can't.
        source.trigger
          ? {
              paymentDue: await this.paymentRequestService.paymentDueFor(
                event,
                registration,
              ),
            }
          : {},
      );
    }

    // Deliveries are recorded once the queued mail is built.
    res.sendStatus(httpStatus.ACCEPTED);
  }

  private emitFee(eventId: string, registrationId: string) {
    void this.realtimeService.emit(
      eventId,
      'registration_fee',
      registrationId,
      'updated',
    );
  }

  private async loadSource(
    eventId: string,
    messageId: string | null,
    templateId: string | null,
  ): Promise<{ renderable: RenderableMessage; trigger: string | null } | null> {
    if (messageId) {
      const message = await this.messageService.getMessageById(
        eventId,
        messageId,
      );
      return message
        ? { renderable: messageToRenderable(message), trigger: null }
        : null;
    }

    if (templateId) {
      const template = await this.messageTemplateService.getMessageTemplateById(
        eventId,
        templateId,
      );
      return template
        ? {
            renderable: templateToRenderable(template),
            trigger: template.trigger,
          }
        : null;
    }

    return null;
  }
}
