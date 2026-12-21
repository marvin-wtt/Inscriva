import httpStatus from 'http-status';
import { RegistrationService } from './registration.service.js';
import {
  RegistrationResource,
  type RegistrationWithBed,
} from './registration.resource.js';
import validator from './registration.validation.js';
import { type Request, type Response } from 'express';
import { RegistrationNotifyMessage } from '#app/registration/messages/notify.mail';
import { RegistrationAcceptedMessage } from '#app/registration/messages/accepted.mail';
import { RegistrationConfirmedMessage } from '#app/registration/messages/confirmed.mail';
import { RegistrationDeletedMessage } from '#app/registration/messages/deleted.mail';
import { RegistrationSubmittedMessage } from '#app/registration/messages/submitted.mail';
import { RegistrationUpdatedMessage } from '#app/registration/messages/updated.mail';
import { RegistrationWaitlistedMessage } from '#app/registration/messages/waitlisted.mail';
import { changesForRegistration } from '#app/registration/registration.changes';
import { BaseController } from '#core/base/BaseController';
import { RealtimeService } from '#core/realtime/RealtimeService';
import ApiError from '#core/router/ApiError';
import { hasEventPermission } from '#app/event/event.guard';
import { inject } from 'inversify';
import { isDeepStrictEqual } from 'node:util';
import * as contentDisposition from 'content-disposition';
import { FileService } from '#app/file/file.service';
import { PaymentRequestService } from '#app/paymentRequest/payment-request.service';
import { RegistrationForm } from '#app/registration/registration.form';
import {
  buildRegistrationExport,
  registrationExportFileName,
} from '#app/registration/registration.export';
import { streamZip } from '#utils/zip';
import { isClientDisconnect } from '#utils/stream';
import logger from '#core/logger';

export class RegistrationController extends BaseController {
  constructor(
    @inject(RegistrationService)
    private readonly registrationService: RegistrationService,
    @inject(RealtimeService)
    private readonly realtimeService: RealtimeService,
    @inject(FileService) private readonly fileService: FileService,
    @inject(PaymentRequestService)
    private readonly paymentRequestService: PaymentRequestService,
  ) {
    super();
  }

  show(req: Request, res: Response) {
    const registration = req.modelOrFail('registration');

    res.resource(new RegistrationResource(registration));
  }

  /**
   * Everything stored about one registration as a ZIP, for an access or
   * portability request (Art. 15, 20). Recorded before it is sent: what counts
   * is that the data was handed out.
   */
  async export(req: Request, res: Response) {
    await req.validate(validator.export);
    const event = req.modelOrFail('event');
    const registration = req.modelOrFail('registration');

    const data = await this.registrationService.getExportData(
      event.id,
      registration.id,
    );
    if (!data) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Registration not found');
    }
    const answers = new RegistrationForm(
      event,
      registration.group,
      registration.locale,
    )
      .load(registration.data)
      .answers();
    const entries = buildRegistrationExport(event, data, answers).map(
      (entry) => ({
        name: entry.name,
        open: () =>
          'file' in entry
            ? this.fileService.getFileStream(entry.file)
            : Promise.resolve(entry.content),
      }),
    );

    await this.registrationService.recordExport(registration);

    res.type('application/zip');
    res.setHeader(
      'Content-Disposition',
      contentDisposition.create(registrationExportFileName(registration)),
    );
    try {
      await streamZip(res, entries);
    } catch (error) {
      if (isClientDisconnect(error)) {
        return;
      }
      // Headers are out: only a cut-off connection can signal the failure.
      logger.error({ err: error }, 'Failed to stream the registration export');
      res.destroy();
    }
  }

  async index(req: Request, res: Response) {
    const event = req.modelOrFail('event');
    await req.validate(validator.index);

    const registrations: RegistrationWithBed[] =
      await this.registrationService.queryRegistrations(event.id);

    res.resource(RegistrationResource.collection(registrations));
  }

  async store(req: Request, res: Response) {
    const event = req.modelOrFail('event');
    const {
      body: { form, locale, group, displayed },
    } = await req.validate(validator.store(event, req.preferredLocale()));

    const registration = await this.registrationService.createRegistration(
      event,
      {
        form,
        locale,
        group,
        uploadSessionId: req.sessionId,
        displayed,
      },
    );

    // Notify participant
    if (registration.status === 'ACCEPTED') {
      await RegistrationConfirmedMessage.enqueueFor(event, registration, {
        paymentDue: await this.paymentRequestService.paymentDueFor(
          event,
          registration,
        ),
      });
      await this.requestOnAcceptance(event, registration.id);
    } else if (registration.status === 'WAITLISTED') {
      await RegistrationWaitlistedMessage.enqueueFor(event, registration);
    } else {
      await RegistrationSubmittedMessage.enqueueFor(event, registration);
    }

    // Notify contact email
    await RegistrationNotifyMessage.enqueue({ event, registration });

    void this.realtimeService.emit(
      event.id,
      'registration',
      registration.id,
      'created',
    );

    // The fees view lists every registration by its own resource.

    void this.realtimeService.emit(
      event.id,
      'registration_fee',
      registration.id,
      'created',
    );

    res
      .status(httpStatus.CREATED)
      .resource(new RegistrationResource(registration));
  }

  async update(req: Request, res: Response) {
    const event = req.modelOrFail('event');
    const {
      body: {
        data,
        customData,
        customFiles,
        status,
        group,
        confirmProofMismatch,
      },
      query: { suppressMessage },
    } = await req.validate(validator.update(event));
    const previousRegistration = req.modelOrFail('registration');

    const updateData = {
      data,
      customData,
      customFiles,
      status,
      group,
      confirmProofMismatch,
    };

    const registration = await this.registrationService.updateRegistrationById(
      event,
      previousRegistration.id,
      updateData,
      req.sessionId,
    );

    if (!suppressMessage) {
      if (
        data !== undefined &&
        !isDeepStrictEqual(previousRegistration.data, registration.data)
      ) {
        await RegistrationUpdatedMessage.enqueueFor(event, registration, {
          changes: changesForRegistration(
            event,
            previousRegistration,
            registration,
          ),
        });
      }

      if (
        previousRegistration.status === 'PENDING' &&
        registration.status === 'ACCEPTED'
      ) {
        await RegistrationConfirmedMessage.enqueueFor(event, registration, {
          paymentDue: await this.paymentRequestService.paymentDueFor(
            event,
            registration,
          ),
        });
        await this.requestOnAcceptance(event, registration.id);
      }

      if (
        previousRegistration.status === 'WAITLISTED' &&
        registration.status === 'ACCEPTED'
      ) {
        await RegistrationAcceptedMessage.enqueueFor(event, registration, {
          paymentDue: await this.paymentRequestService.paymentDueFor(
            event,
            registration,
          ),
        });
        await this.requestOnAcceptance(event, registration.id);
      }

      if (
        previousRegistration.status === 'PENDING' &&
        registration.status === 'WAITLISTED'
      ) {
        await RegistrationWaitlistedMessage.enqueueFor(event, registration);
      }
    }

    void this.realtimeService.emit(
      event.id,
      'registration',
      registration.id,
      'updated',
    );

    // The fees view lists every registration by its own resource.

    void this.realtimeService.emit(
      event.id,

      'registration_fee',

      registration.id,

      'updated',
    );

    res.resource(new RegistrationResource(registration));
  }

  async destroy(req: Request, res: Response) {
    const {
      query: { suppressMessage, reason, settlement },
    } = await req.validate(validator.destroy);
    const event = req.modelOrFail('event');
    const registration = req.modelOrFail('registration');

    // Keeping or writing off money is a refund decision.
    if (
      settlement &&
      !(await hasEventPermission('event.payments.refund')(req))
    ) {
      throw new ApiError(
        httpStatus.FORBIDDEN,
        'Settling payments needs the refund permission.',
      );
    }

    await this.registrationService.deleteRegistration(
      registration,
      reason,
      settlement,
    );

    if (!suppressMessage) {
      await RegistrationDeletedMessage.enqueueFor(event, registration);
    }

    void this.realtimeService.emit(
      event.id,
      'registration',
      registration.id,
      'deleted',
    );

    // The fees view lists every registration by its own resource.

    void this.realtimeService.emit(
      event.id,

      'registration_fee',

      registration.id,

      'deleted',
    );

    res.status(httpStatus.NO_CONTENT).send();
  }

  /**
   * Right after the confirmation: the payment request, where the event asks
   * on acceptance. The fees view refreshes for it.
   */
  private async requestOnAcceptance(
    event: Parameters<PaymentRequestService['requestOnAcceptance']>[0],
    registrationId: string,
  ) {
    if (
      await this.paymentRequestService.requestOnAcceptance(
        event,
        registrationId,
      )
    ) {
      void this.realtimeService.emit(
        event.id,
        'registration_fee',
        registrationId,
        'updated',
      );
    }
  }
}
