import { describe, expect, it } from 'vitest';
import {
  EventFactory,
  EventManagerFactory,
  RegistrationFactory,
  UserFactory,
} from '../../../database/factories/index.js';
import { generateAccessToken } from './utils/token.js';
import type { Event } from '#generated/prisma/client.js';
import { request } from '../utils/request.js';
import prisma from '../utils/prisma.js';
import { ulid } from 'ulidx';

describe('/api/v1/events/:eventId/roommate-preferences', () => {
  const createEventWithManagerAndToken = async (role = 'DIRECTOR') => {
    const event = await EventFactory.create();
    const user = await UserFactory.create();
    await EventManagerFactory.create({
      event: { connect: { id: event.id } },
      user: { connect: { id: user.id } },
      role,
    });

    return { event, accessToken: await generateAccessToken(user) };
  };

  const createRegistration = (event: Event) => {
    return RegistrationFactory.create({
      event: { connect: { id: event.id } },
    });
  };

  const createPreference = (event: Event, fromId: string, toId: string) => {
    return prisma.roommatePreference.create({
      data: {
        eventId: event.id,
        fromRegistrationId: fromId,
        toRegistrationId: toId,
      },
    });
  };

  describe('GET /api/v1/events/:eventId/roommate-preferences', () => {
    it.each([
      { role: 'DIRECTOR', expectedStatus: 200 },
      { role: 'COORDINATOR', expectedStatus: 200 },
      { role: 'COUNSELOR', expectedStatus: 200 },
      { role: 'VIEWER', expectedStatus: 200 },
    ])(
      'should respond with `$expectedStatus` when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } =
          await createEventWithManagerAndToken(role);

        await request()
          .get(`/api/v1/events/${event.id}/roommate-preferences`)
          .auth(accessToken, { type: 'bearer' })
          .expect(expectedStatus);
      },
    );

    it("should only list the event's own preferences", async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const [a, b] = await Promise.all([
        createRegistration(event),
        createRegistration(event),
      ]);
      const own = await createPreference(event, a.id, b.id);

      const otherEvent = await EventFactory.create();
      const [c, d] = await Promise.all([
        createRegistration(otherEvent),
        createRegistration(otherEvent),
      ]);
      await createPreference(otherEvent, c.id, d.id);

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/roommate-preferences`)
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data).toEqual([
        {
          id: own.id,
          fromRegistrationId: a.id,
          toRegistrationId: b.id,
          answersFingerprint: null,
        },
      ]);
    });

    it('should respond with `403` when user is not event manager', async () => {
      const event = await EventFactory.create();
      const accessToken = await generateAccessToken(await UserFactory.create());

      await request()
        .get(`/api/v1/events/${event.id}/roommate-preferences`)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });
  });

  describe('PUT /api/v1/events/:eventId/roommate-preferences/:registrationId', () => {
    it.each([
      { role: 'DIRECTOR', expectedStatus: 200 },
      { role: 'COORDINATOR', expectedStatus: 200 },
      { role: 'COUNSELOR', expectedStatus: 200 },
      { role: 'VIEWER', expectedStatus: 403 },
    ])(
      'should respond with `$expectedStatus` when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } =
          await createEventWithManagerAndToken(role);
        const [a, b] = await Promise.all([
          createRegistration(event),
          createRegistration(event),
        ]);

        await request()
          .put(`/api/v1/events/${event.id}/roommate-preferences/${a.id}`)
          .send({ registrationIds: [b.id] })
          .auth(accessToken, { type: 'bearer' })
          .expect(expectedStatus);
      },
    );

    it('should replace only the wishes the registration made', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const [a, b, c] = await Promise.all([
        createRegistration(event),
        createRegistration(event),
        createRegistration(event),
      ]);
      await createPreference(event, a.id, b.id);
      const wishedBy = await createPreference(event, c.id, a.id);

      const { body } = await request()
        .put(`/api/v1/events/${event.id}/roommate-preferences/${a.id}`)
        .send({ registrationIds: [c.id] })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data).toEqual([
        expect.objectContaining({
          fromRegistrationId: a.id,
          toRegistrationId: c.id,
        }),
      ]);

      const rows = await prisma.roommatePreference.findMany({
        where: { eventId: event.id },
      });
      expect(rows).toHaveLength(2);
      expect(rows.map((row) => row.id)).toContain(wishedBy.id);
    });

    it('should remove all wishes when given an empty list', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const [a, b] = await Promise.all([
        createRegistration(event),
        createRegistration(event),
      ]);
      await createPreference(event, a.id, b.id);

      await request()
        .put(`/api/v1/events/${event.id}/roommate-preferences/${a.id}`)
        .send({ registrationIds: [] })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(await prisma.roommatePreference.count()).toBe(0);
    });

    it('should replace the wishes with a single row on nothing to link', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const [a, b] = await Promise.all([
        createRegistration(event),
        createRegistration(event),
      ]);
      await createPreference(event, a.id, b.id);
      const fingerprint = 'f'.repeat(64);

      const { body } = await request()
        .put(`/api/v1/events/${event.id}/roommate-preferences/${a.id}`)
        .send({
          registrationIds: [],
          nothingToLink: true,
          answersFingerprint: fingerprint,
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data).toEqual([
        expect.objectContaining({
          fromRegistrationId: a.id,
          toRegistrationId: null,
          answersFingerprint: fingerprint,
        }),
      ]);
      expect(await prisma.roommatePreference.count()).toBe(1);
    });

    it('should replace nothing to link with the wishes saved later', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const [a, b] = await Promise.all([
        createRegistration(event),
        createRegistration(event),
      ]);
      const url = `/api/v1/events/${event.id}/roommate-preferences/${a.id}`;

      await request()
        .put(url)
        .send({ registrationIds: [], nothingToLink: true })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
      await request()
        .put(url)
        .send({ registrationIds: [b.id] })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      const rows = await prisma.roommatePreference.findMany();
      expect(rows.map((row) => row.toRegistrationId)).toEqual([b.id]);
    });

    it('should reject nothing to link together with wishes', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const [a, b] = await Promise.all([
        createRegistration(event),
        createRegistration(event),
      ]);

      await request()
        .put(`/api/v1/events/${event.id}/roommate-preferences/${a.id}`)
        .send({ registrationIds: [b.id], nothingToLink: true })
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it('should reject a wish for oneself', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const a = await createRegistration(event);

      await request()
        .put(`/api/v1/events/${event.id}/roommate-preferences/${a.id}`)
        .send({ registrationIds: [a.id] })
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it('should reject duplicate wishes', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const [a, b] = await Promise.all([
        createRegistration(event),
        createRegistration(event),
      ]);

      await request()
        .put(`/api/v1/events/${event.id}/roommate-preferences/${a.id}`)
        .send({ registrationIds: [b.id, b.id] })
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it("should reject another event's registration and keep the old wishes", async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const [a, b] = await Promise.all([
        createRegistration(event),
        createRegistration(event),
      ]);
      await createPreference(event, a.id, b.id);
      const foreign = await createRegistration(await EventFactory.create());

      await request()
        .put(`/api/v1/events/${event.id}/roommate-preferences/${a.id}`)
        .send({ registrationIds: [foreign.id] })
        .auth(accessToken, { type: 'bearer' })
        .expect(400);

      expect(await prisma.roommatePreference.count()).toBe(1);
    });

    it('should respond with `404` for an unknown registration', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const b = await createRegistration(event);

      await request()
        .put(`/api/v1/events/${event.id}/roommate-preferences/${ulid()}`)
        .send({ registrationIds: [b.id] })
        .auth(accessToken, { type: 'bearer' })
        .expect(404);
    });

    it('should delete wishes with the registration', async () => {
      const { event } = await createEventWithManagerAndToken();
      const [a, b] = await Promise.all([
        createRegistration(event),
        createRegistration(event),
      ]);
      await createPreference(event, a.id, b.id);

      await prisma.registration.delete({ where: { id: b.id } });

      expect(await prisma.roommatePreference.count()).toBe(0);
    });
  });
});
