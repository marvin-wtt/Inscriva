import { describe, expect, it, vi } from 'vitest';
import {
  EventFactory,
  EventManagerFactory,
  MessageTemplateFactory,
  RegistrationFactory,
  UserFactory,
} from '../../../prisma/factories/index.js';
import { request } from '../utils/request.js';
import prisma from '../utils/prisma.js';
import { generateAccessToken } from './utils/token.js';
import { expectEmailCount, mailer } from '../utils/mail.js';
import { EVENT_PRESETS } from '#app/event/presets/index';
import type { BuiltMail } from '#core/mail/mail.types';
import { resolve } from '#core/ioc/container';
import { MailService } from '#core/mail/mail.service';
import { PaymentRequestService } from '#app/paymentRequest/payment-request.service';
import type { Event, Registration } from '#generated/prisma/client.js';
import type {
  PaymentCollection,
  PaymentRequestResult,
  RegistrationFee,
} from '@inscriva/common/entities';

const IBAN = 'DE89370400440532013000';

describe('payment requests', () => {
  const addManager = async (event: Event, role: string) => {
    const user = await UserFactory.create();
    await EventManagerFactory.create({
      event: { connect: { id: event.id } },
      user: { connect: { id: user.id } },
      role,
    });

    return await generateAccessToken(user);
  };

  const withTemplate = (event: Event, trigger: string) => {
    const preset =
      EVENT_PRESETS.camp.messageTemplates[
        trigger as 'payment_requested' | 'payment_reminder'
      ];

    return MessageTemplateFactory.create({
      event: { connect: { id: event.id } },
      trigger,
      group: 'de',
      subject: preset.subject.en,
      body: preset.body.en,
    });
  };

  const setup = async ({
    iban = IBAN as string | null,
    role = 'DIRECTOR',
  } = {}) => {
    const event = await EventFactory.create({
      currency: 'EUR',
      startAt: new Date('2027-07-01T00:00:00Z'),
      endAt: new Date('2027-07-10T00:00:00Z'),
    });
    await prisma.financeFund.updateMany({
      where: { eventId: event.id },
      data: { bankIban: iban, bankAccountHolder: 'Verein e.V.' },
    });
    const token = await addManager(event, role);
    const registration = await RegistrationFactory.create({
      event: { connect: { id: event.id } },
      group: 'de',
      quotedAmount: 20000,
      currency: 'EUR',
    });
    await withTemplate(event, 'payment_requested');

    return { event, token, registration };
  };

  const url = (event: Event) => `/api/v1/events/${event.id}/payment-requests`;

  const ask = (
    event: Event,
    token: string,
    registrations: Registration[],
    extra: Record<string, unknown> = {},
  ) =>
    request()
      .post(url(event))
      .send({ registrationIds: registrations.map(({ id }) => id), ...extra })
      .auth(token, { type: 'bearer' });

  const fee = async (
    event: Event,
    registration: Registration,
    token: string,
  ) => {
    const { body } = await request()
      .get(
        `/api/v1/events/${event.id}/payments/registrations/${registration.id}`,
      )
      .auth(token, { type: 'bearer' })
      .expect(200);

    return body.data as RegistrationFee;
  };

  const sentMail = (index = 0) =>
    vi.mocked(mailer.sendMail).mock.calls[index]?.[0] as BuiltMail;

  describe('settings', () => {
    it('start with both automations off', async () => {
      const { event, token } = await setup();

      const { body } = await request()
        .get(`${url(event)}/collection`)
        .auth(token, { type: 'bearer' })
        .expect(200);

      const collection = body.data as PaymentCollection;
      expect(collection.settings).toMatchObject({
        autoRequests: false,
        autoReminders: false,
      });
      expect(collection.groups).toEqual([
        expect.objectContaining({
          group: 'de',
          options: [
            expect.objectContaining({ kind: 'bank_transfer', iban: IBAN }),
          ],
        }),
      ]);
    });

    it('remember when reminders were switched on', async () => {
      const { event, token } = await setup();

      await request()
        .patch(`${url(event)}/collection`)
        .send({ autoReminders: true, maxReminders: 3 })
        .auth(token, { type: 'bearer' })
        .expect(200);

      const row = await prisma.paymentCollection.findUniqueOrThrow({
        where: { eventId: event.id },
      });
      expect(row.autoRemindersSince).not.toBeNull();
      expect(row.maxReminders).toBe(3);
    });
  });

  it('needs a date for a fixed due date', async () => {
    const { event, token } = await setup();
    const update = (data: Record<string, unknown>) =>
      request()
        .patch(`${url(event)}/collection`)
        .send(data)
        .auth(token, { type: 'bearer' });

    await update({ dueRule: 'FIXED_DATE' }).expect(400);
    await update({ dueRule: 'FIXED_DATE', dueDate: '2027-05-01' }).expect(200);
    await update({ dueDate: null }).expect(400);
  });

  describe('requesting by hand', () => {
    it('asks for the whole deposit beside what was paid unasked', async () => {
      const { event, token, registration } = await setup();
      await request()
        .post(
          `/api/v1/events/${event.id}/payments/registrations/${registration.id}?suppressMessage=true`,
        )
        .send({ amount: 5000, method: 'BANK_TRANSFER', paidOn: '2027-01-20' })
        .auth(token, { type: 'bearer' })
        .expect(201);

      await ask(event, token, [registration], {
        deposit: { amount: 5000 },
      }).expect(201);

      expect(sentMail().html).toContain('<strong>€50.00</strong>');
    });

    it('records nothing for a mail that could not be queued', async () => {
      const { event, token, registration } = await setup();
      const other = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        group: 'de',
        quotedAmount: 20000,
        currency: 'EUR',
      });
      const dispatch = vi
        .spyOn(resolve(MailService), 'dispatchMailBulk')
        .mockRejectedValueOnce(new Error('queue down'));

      const { body } = await ask(event, token, [registration, other]).expect(
        201,
      );
      dispatch.mockRestore();

      const result = body.data as PaymentRequestResult;
      expect(result.requested).toHaveLength(1);
      expect(result.skipped).toEqual([
        expect.objectContaining({ reason: 'FAILED' }),
      ]);
      expect(await prisma.paymentRequest.count()).toBe(1);
    });

    it('mails how to pay and records the request', async () => {
      const { event, token, registration } = await setup();

      const { body } = await ask(event, token, [registration], {
        dueOn: '2027-05-01',
      }).expect(201);

      expect((body.data as PaymentRequestResult).requested).toEqual([
        registration.id,
      ]);
      expectEmailCount(1);
      const html = sentMail().html ?? '';
      expect(html).toContain('<strong>€200.00</strong>');
      expect(html).toContain('DE89 3704 0044 0532 0130 00');
      expect(html).toContain(registration.paymentReference);
      expect(html).not.toContain('deposit');

      const { requests } = await fee(event, registration, token);
      expect(requests).toEqual([
        expect.objectContaining({ amount: null, dueOn: '2027-05-01' }),
      ]);
    });

    it('asks for a deposit as a share of the fee, then for the rest', async () => {
      const { event, token, registration } = await setup();

      await ask(event, token, [registration], {
        deposit: { percent: 20 },
      }).expect(201);
      expect(sentMail().html).toContain('<strong>€40.00</strong>');
      expect(sentMail().html).toContain('deposit');

      await ask(event, token, [registration]).expect(201);
      expect(sentMail(1).html).toContain('<strong>€200.00</strong>');

      const { requests } = await fee(event, registration, token);
      expect(requests.map(({ amount }) => amount)).toEqual([4000, null]);
    });

    it('sends nothing without payment details', async () => {
      const { event, token, registration } = await setup({ iban: null });

      const { body } = await ask(event, token, [registration]).expect(201);

      expect((body.data as PaymentRequestResult).skipped).toEqual([
        { registrationId: registration.id, reason: 'NO_PAYMENT_OPTIONS' },
      ]);
      expectEmailCount(0);
      expect(
        await prisma.paymentRequest.count({
          where: { registrationId: registration.id },
        }),
      ).toBe(0);
    });

    it('skips registrations that are not accepted', async () => {
      const { event, token } = await setup();
      const pending = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        status: 'PENDING',
        quotedAmount: 20000,
      });

      const { body } = await ask(event, token, [pending]).expect(201);

      expect((body.data as PaymentRequestResult).skipped).toEqual([
        { registrationId: pending.id, reason: 'NOT_ACCEPTED' },
      ]);
    });

    it.each([
      { role: 'TREASURER', status: 201 },
      { role: 'COORDINATOR', status: 403 },
      { role: 'VIEWER', status: 403 },
    ])('is $status for a $role', async ({ role, status }) => {
      const { event, registration } = await setup();
      const token = await addManager(event, role);

      await ask(event, token, [registration]).expect(status);
    });
  });

  describe('on acceptance', () => {
    it('requests a newly accepted registration when switched on', async () => {
      const { event, token } = await setup();
      await prisma.paymentCollection.create({
        data: { eventId: event.id, autoRequests: true },
      });
      const pending = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        group: 'de',
        status: 'PENDING',
        quotedAmount: 20000,
        currency: 'EUR',
      });

      await request()
        .patch(`/api/v1/events/${event.id}/registrations/${pending.id}`)
        .send({ status: 'ACCEPTED' })
        .auth(token, { type: 'bearer' })
        .expect(200);

      expect(
        await prisma.paymentRequest.count({
          where: { registrationId: pending.id },
        }),
      ).toBe(1);
    });

    it('requests nobody while switched off', async () => {
      const { event, token } = await setup();
      const pending = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        group: 'de',
        status: 'PENDING',
        quotedAmount: 20000,
      });

      await request()
        .patch(`/api/v1/events/${event.id}/registrations/${pending.id}`)
        .send({ status: 'ACCEPTED' })
        .auth(token, { type: 'bearer' })
        .expect(200);

      expect(
        await prisma.paymentRequest.count({
          where: { registrationId: pending.id },
        }),
      ).toBe(0);
    });
  });

  describe('reminders', () => {
    // 10:00 in Berlin, inside the reminder hours.
    const morning = new Date('2027-02-01T09:00:00Z');

    const overdue = async () => {
      const context = await setup();
      await withTemplate(context.event, 'payment_reminder');
      await prisma.paymentCollection.create({
        data: {
          eventId: context.event.id,
          autoRemindersSince: new Date('2027-01-01T00:00:00Z'),
        },
      });
      await prisma.paymentRequest.create({
        data: {
          registrationId: context.registration.id,
          dueOn: '2027-01-15',
          requestedAt: new Date('2027-01-01T00:00:00Z'),
        },
      });

      return context;
    };

    it('reminds an overdue request once per due date', async () => {
      const { registration } = await overdue();
      const service = resolve(PaymentRequestService);

      expect(await service.sendDueReminders(morning)).toBe(1);
      expect(await service.sendDueReminders(morning)).toBe(0);

      expectEmailCount(1);
      expect(sentMail().html).toContain('have not yet received');
      const request = await prisma.paymentRequest.findFirstOrThrow({
        where: { registrationId: registration.id },
      });
      expect(request.reminderCount).toBe(1);
    });

    it('refuses by hand without an active template, and counts nothing', async () => {
      const { event, registration, token } = await overdue();
      await prisma.messageTemplate.updateMany({
        where: { eventId: event.id, trigger: 'payment_reminder' },
        data: { paused: true },
      });

      await request()
        .post(`${url(event)}/registrations/${registration.id}/reminders`)
        .auth(token, { type: 'bearer' })
        .expect(409);

      const row = await prisma.paymentRequest.findFirstOrThrow({
        where: { registrationId: registration.id },
      });
      expect(row.reminderCount).toBe(0);
      expectEmailCount(0);
    });

    it('sends nothing at night', async () => {
      await overdue();

      expect(
        await resolve(PaymentRequestService).sendDueReminders(
          new Date('2027-02-01T22:00:00Z'),
        ),
      ).toBe(0);
    });

    it('stops once the request is paid', async () => {
      const { event, registration, token } = await overdue();
      await request()
        .post(
          `/api/v1/events/${event.id}/payments/registrations/${registration.id}?suppressMessage=true`,
        )
        .send({ amount: 20000, method: 'BANK_TRANSFER', paidOn: '2027-01-20' })
        .auth(token, { type: 'bearer' })
        .expect(201);

      expect(
        await resolve(PaymentRequestService).sendDueReminders(morning),
      ).toBe(0);
    });

    it('moves with a changed due date without adding reminders', async () => {
      const { event, registration, token } = await overdue();

      await request()
        .put(`${url(event)}/registrations/${registration.id}/due-date`)
        .send({ dueOn: '2027-03-01' })
        .auth(token, { type: 'bearer' })
        .expect(204);

      expect(
        await resolve(PaymentRequestService).sendDueReminders(morning),
      ).toBe(0);
    });
  });
});
