import { describe, expect, it, vi } from 'vitest';
import {
  NewsletterFactory,
  NewsletterSubscriberFactory,
  OrganizationFactory,
  UserFactory,
} from '../../../database/factories/index.js';
import { generateAccessToken } from './utils/token.js';
import { request } from '../utils/request.js';
import { models } from '#core/database/orm.client';
import { countRows } from '../../../database/count-rows';
import { expectEmailCount, expectEmailWith } from '../utils/mail.js';
import { resolve } from '#core/ioc/container';
import { CaptchaService } from '#core/captcha/captcha.service';

const BASE = '/api/v1/newsletters';
const DAY = 24 * 60 * 60 * 1000;

const url = (newsletterId: string) => `${BASE}/${newsletterId}/signup`;

const createNewsletter = async ({
  publicSignup = true,
  verificationStatus = 'VERIFIED',
}: {
  publicSignup?: boolean;
  verificationStatus?: 'VERIFIED' | 'PENDING';
} = {}) => {
  return NewsletterFactory.create({
    name: 'Summer News',
    description: 'What happens next summer',
    publicSignup,
    organizationId: (
      await models().Organization.create(
        OrganizationFactory.build({
          name: 'Youth Club',
          verificationStatus,
        }),
      )
    ).id,
  });
};

const signup = { email: 'self@example.com', consent: true };

describe('newsletter public sign-up', () => {
  describe(`GET ${BASE}/:newsletterId/signup`, () => {
    it('should describe the newsletter to anyone', async () => {
      const newsletter = await createNewsletter();

      const { body } = await request().get(url(newsletter.id)).expect(200);

      expect(body.data).toEqual({
        newsletterName: 'Summer News',
        description: 'What happens next summer',
        organizationName: 'Youth Club',
      });
    });

    it('should respond with `404` when the page is disabled', async () => {
      const newsletter = await createNewsletter({ publicSignup: false });

      await request().get(url(newsletter.id)).expect(404);
    });

    it('should respond with `404` when the organization is not verified', async () => {
      const newsletter = await createNewsletter({
        verificationStatus: 'PENDING',
      });

      await request().get(url(newsletter.id)).expect(404);
    });
  });

  describe(`POST ${BASE}/:newsletterId/signup`, () => {
    it('should add a pending subscriber and send a confirmation', async () => {
      const newsletter = await createNewsletter();

      await request()
        .post(url(newsletter.id))
        .send({ ...signup, name: 'Sam', locale: 'fr-FR' })
        .expect(202);

      const record = await models()
        .NewsletterSubscriber.where({
          newsletterId: newsletter.id,
          email: signup.email,
        })
        .firstOrThrow();
      expect(record).toMatchObject({
        name: 'Sam',
        locale: 'fr-FR',
        confirmedAt: null,
      });
      expect(record.confirmationToken).toHaveLength(64);
      expectEmailCount(1);
      expectEmailWith({ to: { name: 'Sam', address: signup.email } });
    });

    it('should not resend right after a confirmation was sent', async () => {
      const newsletter = await createNewsletter();
      const subscriber = await NewsletterSubscriberFactory.pending({
        newsletterId: newsletter.id,
        email: signup.email,
      });

      await request().post(url(newsletter.id)).send(signup).expect(202);

      const record = await models()
        .NewsletterSubscriber.where({ id: subscriber.id })
        .firstOrThrow();
      expect(record.confirmationToken).toBe(subscriber.confirmationToken);
      expectEmailCount(0);
    });

    it('should resend to a pending address once the cooldown passed', async () => {
      const newsletter = await createNewsletter();
      const subscriber = await NewsletterSubscriberFactory.pending({
        newsletterId: newsletter.id,
        email: signup.email,
        subscribedAt: new Date(Date.now() - 2 * DAY),
      });

      await request().post(url(newsletter.id)).send(signup).expect(202);

      const record = await models()
        .NewsletterSubscriber.where({ id: subscriber.id })
        .firstOrThrow();
      expect(record.confirmationToken).not.toBe(subscriber.confirmationToken);
      expectEmailCount(1);
    });

    it('should answer the same for a confirmed address and leave it alone', async () => {
      const newsletter = await createNewsletter();
      const subscriber = await NewsletterSubscriberFactory.create({
        newsletterId: newsletter.id,
        email: signup.email,
      });

      const { body } = await request()
        .post(url(newsletter.id))
        .send(signup)
        .expect(202);

      expect(body).toEqual({});
      const record = await models()
        .NewsletterSubscriber.where({ id: subscriber.id })
        .firstOrThrow();
      expect(record).toEqual(subscriber);
      expectEmailCount(0);
    });

    it('should respond with `400` without consent', async () => {
      const newsletter = await createNewsletter();

      await request()
        .post(url(newsletter.id))
        .send({ email: signup.email, consent: false })
        .expect(400);

      expectEmailCount(0);
    });

    it('should respond with `404` when the page is disabled', async () => {
      const newsletter = await createNewsletter({ publicSignup: false });

      await request().post(url(newsletter.id)).send(signup).expect(404);

      expect(await countRows(models().NewsletterSubscriber)).toBe(0);
      expectEmailCount(0);
    });

    it('should respond with `404` when the organization is not verified', async () => {
      const newsletter = await createNewsletter({
        verificationStatus: 'PENDING',
      });

      await request().post(url(newsletter.id)).send(signup).expect(404);

      expectEmailCount(0);
    });

    it('should require the captcha', async () => {
      const service = resolve(CaptchaService);
      vi.spyOn(service, 'enabled', 'get').mockReturnValue(true);
      const verify = vi.spyOn(service, 'verify').mockResolvedValue(false);
      const newsletter = await createNewsletter();

      await request()
        .post(url(newsletter.id))
        .set('X-Captcha-Token', 'token')
        .send(signup)
        .expect(403);

      expect(verify).toHaveBeenCalledWith(
        'token',
        'newsletter-signup',
        expect.anything(),
      );
      expectEmailCount(0);
    });
  });

  describe(`PATCH ${BASE}/:newsletterId`, () => {
    it('should be disabled by default and switchable by an owner', async () => {
      const user = await UserFactory.create();
      const newsletter = await NewsletterFactory.create({
        organizationId: (
          await models().Organization.create(
            OrganizationFactory.build({ verificationStatus: 'VERIFIED' }),
          )
        ).id,
        managers: (managers) =>
          managers.create({ userId: user.id, role: 'OWNER' }),
      });
      const accessToken = await generateAccessToken(user);

      const { body: before } = await request()
        .get(`${BASE}/${newsletter.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
      expect(before.data.publicSignup).toBe(false);

      const { body } = await request()
        .patch(`${BASE}/${newsletter.id}`)
        .send({ publicSignup: true })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
      expect(body.data.publicSignup).toBe(true);
    });

    it('should not let a viewer switch it on', async () => {
      const user = await UserFactory.create();
      const newsletter = await NewsletterFactory.create({
        organizationId: (
          await models().Organization.create(
            OrganizationFactory.build({ verificationStatus: 'VERIFIED' }),
          )
        ).id,
        managers: (managers) =>
          managers.create({ userId: user.id, role: 'VIEWER' }),
      });

      await request()
        .patch(`${BASE}/${newsletter.id}`)
        .send({ publicSignup: true })
        .auth(await generateAccessToken(user), { type: 'bearer' })
        .expect(403);
    });
  });
});
