import { describe, expect, it, vi } from 'vitest';
import {
  AdminAccessGrantFactory,
  EventFactory,
  EventManagerFactory,
  NewsletterFactory,
  OrganizationFactory,
  OrganizationMemberFactory,
  UserFactory,
} from '../../../database/factories/index.js';
import { expectEmailTo, mailer } from '../utils/mail.js';
import { request } from '../utils/request.js';
import prisma from '../utils/prisma.js';
import { generateAccessToken } from './utils/token.js';

const createAdmin = async () => {
  const user = await UserFactory.create({ role: 'ADMIN' });

  return { user, accessToken: await generateAccessToken(user) };
};

describe('administrator access', () => {
  describe('scoped guards', () => {
    it('refuses an administrator without a grant with ADMIN_ACCESS_REQUIRED', async () => {
      const event = await EventFactory.create();
      const { accessToken } = await createAdmin();

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/registrations`)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);

      expect(body.errorCode).toBe('ADMIN_ACCESS_REQUIRED');
    });

    it('lets an administrator with an active grant through', async () => {
      const event = await EventFactory.create();
      const { user, accessToken } = await createAdmin();
      await AdminAccessGrantFactory.create({
        userId: user.id,
        scope: 'event',
        scopeId: event.id,
      });

      await request()
        .get(`/api/v1/events/${event.id}/registrations`)
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
    });

    it('passes an administrator on their own role without a grant', async () => {
      const event = await EventFactory.create();
      const { user, accessToken } = await createAdmin();
      await EventManagerFactory.create({
        event: { connect: { id: event.id } },
        user: { connect: { id: user.id } },
        role: 'VIEWER',
      });

      await request()
        .get(`/api/v1/events/${event.id}/registrations`)
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      // Viewers can't delete; that part still needs a grant.
      const { body } = await request()
        .delete(`/api/v1/events/${event.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
      expect(body.errorCode).toBe('ADMIN_ACCESS_REQUIRED');
    });

    it.each([
      ['expired', { expiresAt: new Date(Date.now() - 1000) }],
      ['ended', { endedAt: new Date() }],
    ])('refuses an %s grant', async (_, overrides) => {
      const event = await EventFactory.create();
      const { user, accessToken } = await createAdmin();
      await AdminAccessGrantFactory.create({
        userId: user.id,
        scope: 'event',
        scopeId: event.id,
        ...overrides,
      });

      await request()
        .get(`/api/v1/events/${event.id}/registrations`)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('does not open another event with a grant for one', async () => {
      const event = await EventFactory.create();
      const other = await EventFactory.create();
      const { user, accessToken } = await createAdmin();
      await AdminAccessGrantFactory.create({
        userId: user.id,
        scope: 'event',
        scopeId: event.id,
      });

      await request()
        .get(`/api/v1/events/${other.id}/registrations`)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it("does not open an organization's events with a grant for the organization", async () => {
      const organization = await OrganizationFactory.create();
      const event = await EventFactory.create({
        organization: { connect: { id: organization.id } },
      });
      const { user, accessToken } = await createAdmin();
      await AdminAccessGrantFactory.create({
        userId: user.id,
        scope: 'organization',
        scopeId: organization.id,
      });

      await request()
        .get(`/api/v1/organizations/${organization.id}/members`)
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
      await request()
        .get(`/api/v1/events/${event.id}/registrations`)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('keeps admin-only routes open without a grant', async () => {
      const { accessToken } = await createAdmin();

      await request()
        .get('/api/v1/admin/overview')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
      await request()
        .get('/api/v1/admin/organizations')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
    });
  });

  describe('GET /api/v1/admin/access-grants', () => {
    it("lists every administrator's grants with the resource name", async () => {
      const event = await EventFactory.create();
      const { user } = await createAdmin();
      const { accessToken } = await createAdmin();
      const grant = await AdminAccessGrantFactory.create({
        userId: user.id,
        scope: 'event',
        scopeId: event.id,
      });

      const { body } = await request()
        .get('/api/v1/admin/access-grants')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data).toEqual([
        expect.objectContaining({
          id: grant.id,
          user: { id: user.id, name: user.name, email: user.email },
          subjectName: event.name,
        }),
      ]);
      expect(body.meta.total).toBe(1);
    });

    it('filters by active and scope', async () => {
      const event = await EventFactory.create();
      const organization = await OrganizationFactory.create();
      const { user, accessToken } = await createAdmin();
      const active = await AdminAccessGrantFactory.create({
        userId: user.id,
        scope: 'event',
        scopeId: event.id,
      });
      await AdminAccessGrantFactory.create({
        userId: user.id,
        scope: 'event',
        scopeId: event.id,
        endedAt: new Date(),
      });
      await AdminAccessGrantFactory.create({
        userId: user.id,
        scope: 'organization',
        scopeId: organization.id,
      });

      const { body } = await request()
        .get('/api/v1/admin/access-grants')
        .query({ active: 'true', scope: 'event' })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data.map((g: { id: string }) => g.id)).toEqual([active.id]);
    });

    it('is for administrators only', async () => {
      const user = await UserFactory.create();

      await request()
        .get('/api/v1/admin/access-grants')
        .auth(await generateAccessToken(user), { type: 'bearer' })
        .expect(403);
    });
  });

  describe('POST /api/v1/admin/access-grants', () => {
    it('grants access with a reason and audits it', async () => {
      const event = await EventFactory.create();
      const { user, accessToken } = await createAdmin();

      const { body } = await request()
        .post('/api/v1/admin/access-grants')
        .send({
          scope: 'event',
          scopeId: event.id,
          reason: 'Support ticket 42',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expect(body.data).toMatchObject({
        scope: 'event',
        scopeId: event.id,
        reason: 'Support ticket 42',
        endedAt: null,
      });

      const entry = await prisma.auditLog.findFirstOrThrow({
        where: { entityType: 'adminAccessGrant', entityId: body.data.id },
      });
      expect(entry).toMatchObject({
        action: 'granted',
        eventId: event.id,
        actorId: user.id,
      });
      // The reason is free text and stays on the grant.
      expect(JSON.stringify(entry.details)).not.toContain('Support ticket');

      await request()
        .get(`/api/v1/events/${event.id}/registrations`)
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
    });

    describe('notification', () => {
      const grantAccess = (
        accessToken: string,
        scope: 'event' | 'newsletter' | 'organization',
        scopeId: string,
      ) =>
        request()
          .post('/api/v1/admin/access-grants')
          .send({ scope, scopeId, reason: 'Support ticket 42' })
          .auth(accessToken, { type: 'bearer' })
          .expect(201);

      it("mails the event's active directors, without naming the administrator", async () => {
        const event = await EventFactory.create();
        const { user: admin, accessToken } = await createAdmin();
        const director = await UserFactory.create();
        const manage = async (
          userId: string,
          role: string,
          expiresAt: Date | null = null,
        ) =>
          EventManagerFactory.create({
            event: { connect: { id: event.id } },
            user: { connect: { id: userId } },
            role,
            expiresAt,
          });
        await manage(director.id, 'DIRECTOR');
        await manage((await UserFactory.create()).id, 'COORDINATOR');
        await manage(
          (await UserFactory.create()).id,
          'DIRECTOR',
          new Date(Date.now() - 1000),
        );
        await manage(admin.id, 'DIRECTOR');

        await grantAccess(accessToken, 'event', event.id);

        expectEmailTo(director.email, director.name);
        const [[mail]] = vi.mocked(mailer.sendMail).mock.calls;
        expect(mail.text).toContain('Support ticket 42');
        expect(mail.text).not.toContain(admin.name);
      });

      it("mails the newsletter's owners", async () => {
        const newsletter = await NewsletterFactory.create();
        const { accessToken } = await createAdmin();
        const owner = await UserFactory.create();
        const editor = await UserFactory.create();
        await prisma.newsletterManager.createMany({
          data: [
            { newsletterId: newsletter.id, userId: owner.id, role: 'OWNER' },
            { newsletterId: newsletter.id, userId: editor.id, role: 'EDITOR' },
          ],
        });

        await grantAccess(accessToken, 'newsletter', newsletter.id);

        expectEmailTo(owner.email, owner.name);
      });

      it("mails the organization's admins", async () => {
        const organization = await OrganizationFactory.create();
        const { accessToken } = await createAdmin();
        const orgAdmin = await UserFactory.create();
        const member = await UserFactory.create();
        for (const [user, role] of [
          [orgAdmin, 'ADMIN'],
          [member, 'MEMBER'],
        ] as const) {
          await OrganizationMemberFactory.create({
            organization: { connect: { id: organization.id } },
            user: { connect: { id: user.id } },
            role,
          });
        }

        await grantAccess(accessToken, 'organization', organization.id);

        expectEmailTo(orgAdmin.email, orgAdmin.name);
      });
    });

    it('refuses a missing subject', async () => {
      const newsletter = await NewsletterFactory.create();
      await prisma.newsletter.delete({ where: { id: newsletter.id } });
      const { accessToken } = await createAdmin();

      await request()
        .post('/api/v1/admin/access-grants')
        .send({
          scope: 'newsletter',
          scopeId: newsletter.id,
          reason: 'Support ticket 42',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(404);
    });

    it('refuses a second active grant for the same subject', async () => {
      const event = await EventFactory.create();
      const { user, accessToken } = await createAdmin();
      await AdminAccessGrantFactory.create({
        userId: user.id,
        scope: 'event',
        scopeId: event.id,
      });

      await request()
        .post('/api/v1/admin/access-grants')
        .send({
          scope: 'event',
          scopeId: event.id,
          reason: 'Support ticket 42',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(409);
    });

    it('is for administrators only', async () => {
      const event = await EventFactory.create();
      const user = await UserFactory.create();

      await request()
        .post('/api/v1/admin/access-grants')
        .send({
          scope: 'event',
          scopeId: event.id,
          reason: 'Support ticket 42',
        })
        .auth(await generateAccessToken(user), { type: 'bearer' })
        .expect(403);
    });
  });

  describe('DELETE /api/v1/admin/access-grants/:grantId', () => {
    it('ends the grant early and audits it', async () => {
      const event = await EventFactory.create();
      const { user, accessToken } = await createAdmin();
      const grant = await AdminAccessGrantFactory.create({
        userId: user.id,
        scope: 'event',
        scopeId: event.id,
      });

      await request()
        .delete(`/api/v1/admin/access-grants/${grant.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      await request()
        .get(`/api/v1/events/${event.id}/registrations`)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
      expect(
        await prisma.auditLog.count({
          where: { entityId: grant.id, action: 'ended' },
        }),
      ).toBe(1);
    });

    it("does not end another administrator's grant", async () => {
      const event = await EventFactory.create();
      const { user } = await createAdmin();
      const { accessToken } = await createAdmin();
      const grant = await AdminAccessGrantFactory.create({
        userId: user.id,
        scope: 'event',
        scopeId: event.id,
      });

      await request()
        .delete(`/api/v1/admin/access-grants/${grant.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(404);
    });
  });

  describe('deleting the subject', () => {
    it.each([
      ['event', 'events', () => EventFactory.create()],
      ['newsletter', 'newsletters', () => NewsletterFactory.create()],
      ['organization', 'organizations', () => OrganizationFactory.create()],
    ] as const)(
      'ends the grants on a deleted %s',
      async (scope, path, create) => {
        const subject = await create();
        const { user, accessToken } = await createAdmin();
        const grant = await AdminAccessGrantFactory.create({
          userId: user.id,
          scope,
          scopeId: subject.id,
        });

        await request()
          .delete(`/api/v1/${path}/${subject.id}`)
          .auth(accessToken, { type: 'bearer' })
          .expect(204);

        const { body } = await request()
          .get('/api/v1/profile')
          .auth(accessToken, { type: 'bearer' })
          .expect(200);
        expect(body.data.adminAccess).toEqual([]);
        const ended = await prisma.adminAccessGrant.findUnique({
          where: { id: grant.id },
        });
        expect(ended?.endedAt).not.toBeNull();
      },
    );
  });

  describe('GET /api/v1/profile', () => {
    it('lists the active grants', async () => {
      const event = await EventFactory.create();
      const { user, accessToken } = await createAdmin();
      const grant = await AdminAccessGrantFactory.create({
        userId: user.id,
        scope: 'event',
        scopeId: event.id,
      });
      await AdminAccessGrantFactory.create({
        userId: user.id,
        scope: 'event',
        scopeId: event.id,
        endedAt: new Date(),
      });

      const { body } = await request()
        .get('/api/v1/profile')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data.adminAccess).toEqual([
        expect.objectContaining({ id: grant.id, scopeId: event.id }),
      ]);
    });
  });
});
