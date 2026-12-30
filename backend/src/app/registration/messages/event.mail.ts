import type { Event } from '#generated/prisma/client.js';
import type { Registration } from '#app/registration/registration.types';
import logger from '#core/logger';
import { resolve } from '#core/ioc/container';
import { InternalFieldDefinitions } from '#app/internalField/internal-field.definitions';
import {
  RegistrationTemplateMessage,
  type RegistrationMessageExtras,
  type RegistrationTemplatePayload,
} from './template.mail.js';
import {
  loadMessageTemplate,
  templateToRenderable,
} from './renderable-message.js';

/**
 * Sent automatically for a lifecycle trigger, rendered from the
 * `MessageTemplate` the event configured for it — as opposed to an ad-hoc
 * manager-authored `Message`. One subclass per trigger.
 */
export class RegistrationEventMessage extends RegistrationTemplateMessage {
  static readonly trigger: string;
  static readonly type: string;

  static async enqueueFor(
    this: typeof RegistrationEventMessage,
    event: Event,
    registration: Registration,
    extras?: RegistrationMessageExtras,
  ): Promise<void> {
    const payloads = await this.payloadsFor(event, registration, extras);

    await this.enqueueMany(payloads);
  }

  /**
   * For a caller that records the mail as sent: rejects when nothing was
   * queued, be it a refusing queue, a missing or paused template, or no email.
   */
  static async enqueueForOrFail(
    this: typeof RegistrationEventMessage,
    event: Event,
    registration: Registration,
    extras?: RegistrationMessageExtras,
  ): Promise<void> {
    const payloads = await this.payloadsFor(event, registration, extras);
    if (payloads.length === 0) {
      throw new Error(
        `No ${this.trigger} mail to send for registration ${registration.id}`,
      );
    }

    await this.enqueueBulk(payloads, { rethrow: true });
  }

  static async sendFor(
    this: typeof RegistrationEventMessage,
    event: Event,
    registration: Registration,
    extras?: RegistrationMessageExtras,
  ): Promise<void> {
    const payloads = await this.payloadsFor(event, registration, extras);

    await this.sendMany(payloads);
  }

  private static async payloadsFor(
    this: typeof RegistrationEventMessage,
    event: Event,
    registration: Registration,
    extras?: RegistrationMessageExtras,
  ): Promise<RegistrationTemplatePayload[]> {
    const messageTemplate = await loadMessageTemplate(
      event,
      this.trigger,
      registration.group,
    );
    if (!messageTemplate) {
      logger.debug(
        `No message template for trigger ${this.trigger} and event ${event.id}`,
      );
      return [];
    }
    if (messageTemplate.paused) {
      logger.debug(
        `Message template for trigger ${this.trigger} and event ${event.id} is paused`,
      );
      return [];
    }

    return (
      this.prepareForRegistration(
        event,
        registration,
        templateToRenderable(messageTemplate),
        await resolve(InternalFieldDefinitions).ofEvent(event.id),
        extras,
      ) ?? []
    );
  }
}
