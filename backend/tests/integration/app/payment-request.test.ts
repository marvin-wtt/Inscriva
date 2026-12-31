import { describe, expect, it, vi } from 'vitest';
import {
  EventFactory,
  EventManagerFactory,
  MessageTemplateFactory,
  RegistrationFactory,
  UserFactory,
} from '../../../database/factories/index.js';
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
import { requestedOpen } from '@inscriva/common/domain/payment';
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
        methods: ['bank_transfer'],
      });
      expect(collection.groups).toEqual([
        expect.objectContaining({
          group: 'de',
          cashBox: false,
          bankAccount: expect.objectContaining({ iban: IBAN }) as unknown,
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

    it('offers the ways to pay the event chose', async () => {
      const { event, token, registration } = await setup();
      const choose = (methods: string[]) =>
        request()
          .patch(`${url(event)}/collection`)
          .send({ methods })
          .auth(token, { type: 'bearer' });

      await choose([]).expect(400);
      await choose(['cash']).expect(200);
      await ask(event, token, [registration]).expect(201);
      expect(sentMail().html).toContain('ash');
      expect(sentMail().html).not.toContain('DE89 3704');

      await choose(['bank_transfer', 'cash']).expect(200);
      await ask(event, token, [registration]).expect(201);
      expect(sentMail(1).html).toContain('DE89 3704');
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

  it('asks once when two bulk deposits overlap', async () => {
    const { event, token, registration } = await setup();
    const other = await RegistrationFactory.create({
      event: { connect: { id: event.id } },
      group: 'de',
      quotedAmount: 20000,
      currency: 'EUR',
    });
    const bulk = () =>
      ask(event, token, [registration, other], { deposit: { amount: 5000 } });

    await Promise.all([bulk().expect(201), bulk().expect(201)]);

    for (const { id } of [registration, other]) {
      const requests = await prisma.paymentRequest.findMany({
        where: { registrationId: id },
      });
      expect(requests.map(({ amount }) => amount)).toEqual([5000]);
    }
  });

  it('asks anew after the amount due was lowered, paid and raised', async () => {
    const { event, token, registration } = await setup();
    const payments = `/api/v1/events/${event.id}/payments/registrations/${registration.id}`;
    const amountDue = (amount: number) =>
      request()
        .put(`${payments}/amount-due`)
        .send({ amount })
        .auth(token, { type: 'bearer' })
        .expect(200);
    await ask(event, token, [registration]).expect(201);
    await amountDue(16000);
    await request()
      .post(`${payments}?suppressMessage=true`)
      .send({ amount: 16000, method: 'BANK_TRANSFER', paidOn: '2026-12-01' })
      .auth(token, { type: 'bearer' })
      .expect(201);
    await amountDue(18000);

    const { requests, balance } = await fee(event, registration, token);
    expect(balance.outstanding).toBe(2000);
    expect(requestedOpen(requests, balance)).toBe(0);
  });

  describe('sending again', () => {
    const resend = (event: Event, registration: Registration, token: string) =>
      request()
        .post(`${url(event)}/registrations/${registration.id}/resend`)
        .auth(token, { type: 'bearer' });

    it('mails a deposit as it was asked, without asking for more', async () => {
      const { event, token, registration } = await setup();
      await ask(event, token, [registration], {
        deposit: { amount: 5000 },
        dueOn: '2027-03-01',
      }).expect(201);

      await resend(event, registration, token).expect(204);

      expectEmailCount(2);
      expect(sentMail(1).html).toContain('50.00');
      const { requests } = await fee(event, registration, token);
      expect(requests).toHaveLength(1);
      expect(requests[0]).toMatchObject({ amount: 5000, dueOn: '2027-03-01' });
    });

    it('is refused before the first request', async () => {
      const { event, token, registration } = await setup();
      await resend(event, registration, token).expect(409);
      expectEmailCount(0);
    });

    it('from the message history says how to pay', async () => {
      const { event, token, registration } = await setup();
      await ask(event, token, [registration]).expect(201);
      const delivery = await prisma.messageDelivery.findFirstOrThrow({
        where: { registrationId: registration.id },
      });
      const again = () =>
        request()
          .post(
            `/api/v1/events/${event.id}/registrations/${registration.id}/messages/${delivery.id}/resend`,
          )
          .auth(token, { type: 'bearer' });

      await again().expect(202);
      expectEmailCount(2);
      expect(sentMail(1).html).toContain('200.00');
      expect(sentMail(1).html).toContain('/pay/');

      await prisma.registration.update({
        where: { id: registration.id },
        data: { amountDueOverride: 0 },
      });
      await again().expect(409);
      expectEmailCount(2);
    });
  });

  it('asks anew for what was added after everything was paid', async () => {
    const { event, token, registration } = await setup();
    await ask(event, token, [registration]).expect(201);
    await request()
      .post(
        `/api/v1/events/${event.id}/payments/registrations/${registration.id}?suppressMessage=true`,
      )
      .send({ amount: 20000, method: 'BANK_TRANSFER', paidOn: '2026-12-01' })
      .auth(token, { type: 'bearer' })
      .expect(201);
    await prisma.registration.update({
      where: { id: registration.id },
      data: { amountDueOverride: 23000 },
    });

    await ask(event, token, [registration]).expect(201);

    const { requests } = await fee(event, registration, token);
    expect(requests.map(({ askedTotal }) => askedTotal)).toEqual([
      20000, 23000,
    ]);
  });

  it('asks only those never asked for a deposit in bulk', async () => {
    const { event, token, registration } = await setup();
    const other = await RegistrationFactory.create({
      event: { connect: { id: event.id } },
      group: 'de',
      quotedAmount: 20000,
      currency: 'EUR',
    });
    const deposit = { percent: 25 };
    await ask(event, token, [registration], { deposit }).expect(201);

    const { body } = await ask(event, token, [registration, other], {
      deposit,
    }).expect(201);

    expect(body.data).toEqual({
      requested: [other.id],
      skipped: [{ registrationId: registration.id, reason: 'ALREADY_ASKED' }],
    });
  });

  describe('payment page', () => {
    const page = (token: string) =>
      request().get(`/api/v1/payment-pages/${token}`);
    const linkIn = (mail: BuiltMail) =>
      /\/pay\/([\w-]+)"/.exec(mail.html ?? '')?.[1] ?? '';

    it('shows the holder of the mailed link what to pay', async () => {
      const { event, token, registration } = await setup();
      await ask(event, token, [registration], {
        deposit: { percent: 25 },
      }).expect(201);

      const { body, headers } = await page(linkIn(sentMail())).expect(200);

      expect(headers['cache-control']).toBe('no-store');
      expect(body.data).toMatchObject({
        status: 'OPEN',
        reference: expect.stringMatching(
          new RegExp(`^${registration.paymentReference} \\S`),
        ),
        currency: 'EUR',
        amount: 5000,
        outstanding: 20000,
        options: [{ kind: 'bank_transfer', iban: IBAN }],
      });
      expect(Object.keys(body.data as object).sort()).toEqual([
        'amount',
        'contactEmails',
        'currency',
        'dueOn',
        'eventName',
        'name',
        'options',
        'outstanding',
        'reference',
        'status',
      ]);
    });

    it('quotes the event’s own text after the reference', async () => {
      const { event, token, registration } = await setup();
      await request()
        .patch(`${url(event)}/collection`)
        .send({ referenceText: ' Camp 27 ' })
        .auth(token, { type: 'bearer' })
        .expect(200);
      await ask(event, token, [registration]).expect(201);

      const reference = `${registration.paymentReference} Camp 27`;
      const mail = sentMail();
      expect(mail.html).toContain(reference);
      const { body } = await page(linkIn(mail)).expect(200);
      expect(body.data.reference).toBe(reference);
    });

    it('follows the payment, then the registration', async () => {
      const { event, token, registration } = await setup();
      await ask(event, token, [registration]).expect(201);
      const link = linkIn(sentMail());

      await request()
        .post(
          `/api/v1/events/${event.id}/payments/registrations/${registration.id}`,
        )
        .send({ amount: 20000, method: 'BANK_TRANSFER', paidOn: '2026-12-01' })
        .auth(token, { type: 'bearer' })
        .expect(201);
      const paid = await page(link).expect(200);
      expect(paid.body.data).toMatchObject({
        status: 'SETTLED',
        amount: 0,
        options: [],
      });

      await prisma.registration.update({
        where: { id: registration.id },
        data: { status: 'PENDING' },
      });
      const closed = await page(link).expect(200);
      expect(closed.body.data).toMatchObject({ status: 'CLOSED', options: [] });

      await prisma.payment.deleteMany({ where: { eventId: event.id } });
      await prisma.registration.delete({ where: { id: registration.id } });
      await page(link).expect(404);
    });

    it('is handed to those who may request, while something is open', async () => {
      const { event, token, registration } = await setup();
      const get = (auth: string) =>
        request()
          .get(`${url(event)}/registrations/${registration.id}/link`)
          .auth(auth, { type: 'bearer' });
      await get(token).expect(409);
      await ask(event, token, [registration]).expect(201);

      const { body } = await get(token).expect(200);
      expect((body as { data: { url: string } }).data.url).toContain(
        `/pay/${linkIn(sentMail())}`,
      );
      await get(await addManager(event, 'VIEWER')).expect(403);

      await prisma.registration.update({
        where: { id: registration.id },
        data: { amountDueOverride: 0 },
      });
      await get(token).expect(409);
    });

    it('outlives archiving, not the purge of the registration data', async () => {
      const { event, token, registration } = await setup();
      await ask(event, token, [registration]).expect(201);
      const link = linkIn(sentMail());

      await page(`${link.slice(0, 26)}AAAAAAAAAAAAAAAAAAAAAA`).expect(404);

      await prisma.event.update({
        where: { id: event.id },
        data: { archivedAt: new Date() },
      });
      await page(link).expect(200);

      await prisma.event.update({
        where: { id: event.id },
        data: { registrationDataPurgedAt: new Date() },
      });
      await page(link).expect(404);
      await ask(event, token, [registration]).expect(409);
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

    it('goes out by hand only once the payment is overdue', async () => {
      const { event, registration, token } = await overdue();
      const remind = () =>
        request()
          .post(`${url(event)}/registrations/${registration.id}/reminders`)
          .auth(token, { type: 'bearer' });
      const dueOn = (value: string) =>
        prisma.paymentRequest.updateMany({
          where: { registrationId: registration.id },
          data: { dueOn: value },
        });

      await dueOn('2099-01-01');
      await remind().expect(409);
      expectEmailCount(0);

      await dueOn('2020-01-01');
      await remind().expect(204);
      expectEmailCount(1);
    });

    it('counts when it is sent again from the message history', async () => {
      const { event, registration, token } = await overdue();
      const first = await prisma.paymentRequest.updateMany({
        where: { registrationId: registration.id },
        data: { dueOn: '2020-01-01' },
      });
      expect(first.count).toBe(1);
      await request()
        .post(`${url(event)}/registrations/${registration.id}/reminders`)
        .auth(token, { type: 'bearer' })
        .expect(204);
      const delivery = await prisma.messageDelivery.findFirstOrThrow({
        where: { registrationId: registration.id },
      });

      await request()
        .post(
          `/api/v1/events/${event.id}/registrations/${registration.id}/messages/${delivery.id}/resend`,
        )
        .auth(token, { type: 'bearer' })
        .expect(202);

      expectEmailCount(2);
      expect(sentMail(1).html).toContain('/pay/');
      const row = await prisma.paymentRequest.findFirstOrThrow({
        where: { registrationId: registration.id },
      });
      expect(row.reminderCount).toBe(2);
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
