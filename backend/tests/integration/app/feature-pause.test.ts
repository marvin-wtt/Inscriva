import { describe, expect, it } from 'vitest';
import moment from 'moment';
import {
  EventFactory,
  EventManagerFactory,
  NewsletterFactory,
  NewsletterSubscriberFactory,
  OrganizationFactory,
  UserFactory,
} from '../../../database/factories/index.js';
import { request } from '../utils/request.js';
import { models } from '#core/database/orm.client';
import { countRows } from '../../../database/count-rows';
import { generateAccessToken } from './utils/token.js';
import { eventListed } from './fixtures/registration.fixtures.js';
import {
  EVENT_CREATE_ORGANIZATION_ID,
  eventCreateNational,
} from './fixtures/event.fixtures.js';
import { resolve } from '#core/ioc/container';
import { FeaturePauseService } from '#app/featurePause/feature-pause.service';
import type { PausableFeature } from '@inscriva/common/feature-pause';
import type { Translatable } from '@inscriva/common/entities';

const ADMIN_BASE = '/api/v1/admin/paused-features';

const pause = async (
  feature: PausableFeature,
  note: Translatable | null = null,
) => {
  await models().FeaturePause.create({ feature, note: note ?? undefined });
  resolve(FeaturePauseService).invalidate();
};

const createUserWithToken = async (role: 'ADMIN' | 'USER' = 'USER') => {
  const user = await UserFactory.create({ role, name: 'Admin Alice' });
  const accessToken = await generateAccessToken(user);

  return { user, accessToken };
};

const registration = { data: { first_name: 'Jhon', last_name: 'Doe' } };

describe('paused features', () => {
  describe('GET /api/v1/paused-features', () => {
    it('should list nothing while no feature is paused', async () => {
      const { body } = await request()
        .get('/api/v1/paused-features')
        .expect(200);

      expect(body.data).toEqual([]);
    });

    it('should list paused features with their note to anyone', async () => {
      await pause('signup', { default: 'Back on Monday' });

      const { body } = await request()
        .get('/api/v1/paused-features')
        .expect(200);

      expect(body.data).toStrictEqual([
        { feature: 'signup', note: { default: 'Back on Monday' } },
      ]);
    });

    it('should leave out rows for features that are no longer pausable', async () => {
      await models().FeaturePause.create({ feature: 'removedFeature' });

      const { body } = await request()
        .get('/api/v1/paused-features')
        .expect(200);

      expect(body.data).toEqual([]);
    });
  });

  describe('admin endpoints', () => {
    it('should pause a feature and record who paused it', async () => {
      const { user, accessToken } = await createUserWithToken('ADMIN');

      const { body } = await request()
        .put(`${ADMIN_BASE}/signup`)
        .send({ note: null })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data).toMatchObject({
        feature: 'signup',
        note: null,
        pausedBy: { id: user.id, name: 'Admin Alice' },
      });
      expect(
        await models().FeaturePause.where({ feature: 'signup' }).first(),
      ).toMatchObject({ pausedByUserId: user.id });
    });

    it('should take effect on the gated route at once', async () => {
      const { accessToken } = await createUserWithToken('ADMIN');

      await request()
        .put(`${ADMIN_BASE}/signup`)
        .send({ note: null })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      const { body } = await request()
        .post('/api/v1/auth/register')
        .send({
          name: 'testuser',
          email: 'test@email.net',
          password: 'Lantern-Harbor-41',
        })
        .expect(503);
      expect(body.errorCode).toBe('FEATURE_PAUSED');
    });

    it('should edit the note of a pause without changing who paused it', async () => {
      const first = await createUserWithToken('ADMIN');
      const second = await createUserWithToken('ADMIN');

      await request()
        .put(`${ADMIN_BASE}/signup`)
        .send({ note: null })
        .auth(first.accessToken, { type: 'bearer' })
        .expect(200);
      await request()
        .put(`${ADMIN_BASE}/signup`)
        .send({ note: { default: 'Back on Monday' } })
        .auth(second.accessToken, { type: 'bearer' })
        .expect(200);

      const row = await models()
        .FeaturePause.where({ feature: 'signup' })
        .firstOrThrow();
      expect(row.note).toEqual({ default: 'Back on Monday' });
      expect(row.pausedByUserId).toBe(first.user.id);
    });

    it('should resume a feature', async () => {
      const { accessToken } = await createUserWithToken('ADMIN');
      await pause('signup');

      await request()
        .delete(`${ADMIN_BASE}/signup`)
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      expect(await countRows(models().FeaturePause)).toBe(0);
      await request()
        .post('/api/v1/auth/register')
        .send({
          name: 'testuser',
          email: 'test@email.net',
          password: 'Lantern-Harbor-41',
        })
        .expect(201);
    });

    it('should list pauses with who paused them', async () => {
      const { accessToken } = await createUserWithToken('ADMIN');
      await pause('organizations');

      const { body } = await request()
        .get(ADMIN_BASE)
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data).toEqual([
        expect.objectContaining({
          feature: 'organizations',
          pausedAt: expect.any(String),
          pausedBy: null,
        }),
      ]);
    });

    it('should respond with `400` for an unknown feature', async () => {
      const { accessToken } = await createUserWithToken('ADMIN');

      await request()
        .put(`${ADMIN_BASE}/everything`)
        .send({ note: null })
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it('should respond with `403` for a user', async () => {
      const { accessToken } = await createUserWithToken('USER');

      await request()
        .put(`${ADMIN_BASE}/signup`)
        .send({ note: null })
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
      await request()
        .get(ADMIN_BASE)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `401` when unauthenticated', async () => {
      await request()
        .put(`${ADMIN_BASE}/signup`)
        .send({ note: null })
        .expect(401);
    });
  });

  describe('signup', () => {
    it('should refuse new accounts while paused', async () => {
      await pause('signup');

      const { body } = await request()
        .post('/api/v1/auth/register')
        .send({
          name: 'testuser',
          email: 'test@email.net',
          password: 'Lantern-Harbor-41',
        })
        .expect(503);

      expect(body.errorCode).toBe('FEATURE_PAUSED');
      expect(await countRows(models().User)).toBe(0);
    });
  });

  describe('organizations', () => {
    it('should refuse new organizations while paused', async () => {
      const { accessToken } = await createUserWithToken();
      await pause('organizations');

      await request()
        .post('/api/v1/organizations')
        .send({
          name: 'Youth Adventures',
          contactEmail: 'contact@example.com',
          country: 'de',
          addressStreet: 'Example Street 1',
          addressZipCode: '10115',
          addressCity: 'Berlin',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(503);

      expect(await countRows(models().Organization)).toBe(0);
    });
  });

  describe('newsletterSignups', () => {
    const createNewsletter = async (publicSignup = true) =>
      NewsletterFactory.create({
        publicSignup,
        organizationId: (
          await models().Organization.create(
            OrganizationFactory.build({ verificationStatus: 'VERIFIED' }),
          )
        ).id,
      });

    it('should refuse public sign-ups while paused', async () => {
      const newsletter = await createNewsletter();
      await pause('newsletterSignups');

      await request()
        .post(`/api/v1/newsletters/${newsletter.id}/signup`)
        .send({ email: 'self@example.com', consent: true })
        .expect(503);

      expect(await countRows(models().NewsletterSubscriber)).toBe(0);
    });

    it('should still answer `404` for a newsletter without a public page', async () => {
      const newsletter = await createNewsletter(false);
      await pause('newsletterSignups');

      await request()
        .post(`/api/v1/newsletters/${newsletter.id}/signup`)
        .send({ email: 'self@example.com', consent: true })
        .expect(404);
    });
  });

  describe('registrations', () => {
    it('should refuse public registrations while paused', async () => {
      const event = await EventFactory.create(eventListed);
      await pause('registrations');

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/registrations`)
        .send(registration)
        .expect(503);

      expect(body.errorCode).toBe('FEATURE_PAUSED');
      expect(await countRows(models().Registration)).toBe(0);
    });

    // The closed-event refusal comes first, so a pause doesn't change it.
    it('should still answer `401` for an event whose registration is closed', async () => {
      const event = await EventFactory.create({
        ...eventListed,
        registrationClosesAt: moment().subtract(1, 'day').toDate(),
      });
      await pause('registrations');

      await request()
        .post(`/api/v1/events/${event.id}/registrations`)
        .send(registration)
        .expect(401);
    });

    it('should let a manager add a registration while paused', async () => {
      const event = await EventFactory.create(eventListed);
      const { user, accessToken } = await createUserWithToken();
      await EventManagerFactory.create({
        eventId: event.id,
        userId: user.id,
        role: 'DIRECTOR',
      });
      await pause('registrations');

      await request()
        .post(`/api/v1/events/${event.id}/registrations`)
        .send(registration)
        .auth(accessToken, { type: 'bearer' })
        .expect(201);
    });

    it('should accept public registrations once resumed', async () => {
      const event = await EventFactory.create(eventListed);
      await pause('registrations');
      await resolve(FeaturePauseService).resume('registrations');

      await request()
        .post(`/api/v1/events/${event.id}/registrations`)
        .send(registration)
        .expect(201);
    });
  });

  describe('events', () => {
    it('should refuse new events while paused', async () => {
      const { user, accessToken } = await createUserWithToken();
      await models().Organization.create({
        ...OrganizationFactory.build({
          id: EVENT_CREATE_ORGANIZATION_ID,
          verificationStatus: 'VERIFIED',
        }),
        members: (members) =>
          members.create({ userId: user.id, role: 'ADMIN' }),
      });
      await pause('events');

      const { body } = await request()
        .post('/api/v1/events/')
        .send(eventCreateNational)
        .auth(accessToken, { type: 'bearer' })
        .expect(503);

      expect(body.errorCode).toBe('FEATURE_PAUSED');
      expect(await countRows(models().Event)).toBe(0);
    });

    // The permission check comes first, so a pause tells a stranger nothing.
    it('should still answer `403` for a user outside the organization', async () => {
      const { accessToken } = await createUserWithToken();
      await models().Organization.create(
        OrganizationFactory.build({
          id: EVENT_CREATE_ORGANIZATION_ID,
          verificationStatus: 'VERIFIED',
        }),
      );
      await pause('events');

      await request()
        .post('/api/v1/events/')
        .send(eventCreateNational)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });
  });

  describe('uploads', () => {
    it('should refuse file uploads while paused', async () => {
      await pause('uploads');

      const { body } = await request()
        .post('/api/v1/files/')
        .attach('file', `${__dirname}/resources/blank.pdf`)
        .expect(503);

      expect(body.errorCode).toBe('FEATURE_PAUSED');
      expect(await countRows(models().File)).toBe(0);
    });

    it('should still send a message without attachments', async () => {
      const event = await EventFactory.create(eventListed);
      const { user, accessToken } = await createUserWithToken();
      await EventManagerFactory.create({
        eventId: event.id,
        userId: user.id,
        role: 'DIRECTOR',
      });
      await pause('uploads');

      await request()
        .post(`/api/v1/events/${event.id}/messages`)
        .send({
          registrationIds: [],
          subject: 'Hello',
          body: 'World',
          priority: 'normal',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect((res) => expect(res.status).not.toBe(503));
    });
  });

  describe('messages', () => {
    it('should refuse event messages while paused', async () => {
      const event = await EventFactory.create(eventListed);
      const { user, accessToken } = await createUserWithToken();
      await EventManagerFactory.create({
        eventId: event.id,
        userId: user.id,
        role: 'DIRECTOR',
      });
      await pause('messages');

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/messages`)
        .send({
          registrationIds: [],
          subject: 'Hello',
          body: 'World',
          priority: 'normal',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(503);

      expect(body.errorCode).toBe('FEATURE_PAUSED');
      expect(await countRows(models().Message)).toBe(0);
    });

    it('should refuse newsletter messages while paused', async () => {
      const { user, accessToken } = await createUserWithToken();
      const newsletter = await NewsletterFactory.create({
        organizationId: (
          await models().Organization.create(
            OrganizationFactory.build({ verificationStatus: 'VERIFIED' }),
          )
        ).id,
        managers: (managers) =>
          managers.create({ userId: user.id, role: 'OWNER' }),
      });
      await NewsletterSubscriberFactory.create({
        newsletterId: newsletter.id,
      });
      await pause('messages');

      await request()
        .post(`/api/v1/newsletters/${newsletter.id}/messages`)
        .send({ subject: 'Hello', body: '<p>World</p>' })
        .auth(accessToken, { type: 'bearer' })
        .expect(503);

      expect(await countRows(models().NewsletterMessage)).toBe(0);
    });
  });
});
