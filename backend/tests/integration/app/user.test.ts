import { describe, expect, it } from 'vitest';
import {
  EventFactory,
  EventManagerFactory,
  InvitationFactory,
  OrganizationFactory,
  UserFactory,
} from '../../../database/factories/index.js';
import { request } from '../utils/request.js';
import { models } from '#core/database/orm.client';
import { countRows } from '../../../database/count-rows';
import { generateAccessToken } from './utils/token.js';
import { mailedToken } from '../utils/mail.js';
import { ulid } from 'ulidx';

describe('/api/v1/users/', () => {
  const createAdminWithToken = async () => {
    const user = await UserFactory.create({
      role: 'ADMIN',
    });
    const accessToken = await generateAccessToken(user);

    return {
      user,
      accessToken,
    };
  };

  const confirmEmailChange = (address: string) =>
    request()
      .post('/api/v1/auth/confirm-email-change')
      .send({ token: mailedToken(address) })
      .expect(204);

  const createUserWithToken = async () => {
    const user = await UserFactory.create({
      role: 'USER',
    });
    const accessToken = await generateAccessToken(user);

    return {
      user,
      accessToken,
    };
  };

  describe('GET /api/v1/users', () => {
    it('should respond with `200` status code when user is not admin', async () => {
      const { accessToken } = await createAdminWithToken();
      await UserFactory.create();
      await UserFactory.create();

      const { body } = await request()
        .get(`/api/v1/users/`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data.length).toBe(3);
    });

    it.each([
      { sortBy: 'lastSeen', sortType: 'asc' },
      { sortBy: 'lastSeen', sortType: 'desc' },
      { sortBy: 'role', sortType: 'asc' },
      { sortBy: 'name', sortType: 'desc' },
    ])(
      'should list every user once across pages by $sortBy $sortType',
      async ({ sortBy, sortType }) => {
        const { accessToken, user } = await createAdminWithToken();
        const lastSeen = new Date('2026-01-01T12:00:00.000Z');
        // Ties and missing values are where a cursor skips or repeats rows.
        const others = [
          await UserFactory.create({ name: 'Same', lastSeen }),
          await UserFactory.create({ name: 'Same', lastSeen }),
          await UserFactory.create({ name: 'Other', lastSeen: null }),
          await UserFactory.create({ name: 'Another', lastSeen: null }),
        ];

        const seen: string[] = [];
        let cursor: string | undefined;
        do {
          const { body } = await request()
            .get('/api/v1/users/')
            .query({ sortBy, sortType, limit: 1, ...(cursor && { cursor }) })
            .auth(accessToken, { type: 'bearer' })
            .expect(200);
          seen.push(...body.data.map(({ id }: { id: string }) => id));
          cursor = body.meta.nextCursor ?? undefined;
        } while (cursor && seen.length < 10);

        expect(seen.toSorted()).toEqual(
          [user, ...others].map(({ id }) => id).toSorted(),
        );
      },
    );

    it('should respond with `403` status code when user is not admin', async () => {
      const { accessToken } = await createUserWithToken();

      await request()
        .get(`/api/v1/users/`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      await request().get(`/api/v1/users/`).send().expect(401);
    });
  });

  describe('GET /api/v1/users/:userId', () => {
    it('should respond with `200` status code when user is admin', async () => {
      const { accessToken } = await createAdminWithToken();
      const user = await UserFactory.create();

      const { body } = await request()
        .get(`/api/v1/users/${user.id}`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data).toStrictEqual({
        id: user.id,
        name: user.name,
        email: user.email,
        locale: user.locale,
        role: user.role,
        secondFactorEnabled: false,
        locked: user.locked,
        emailVerified: user.emailVerified,
        lastSeen: null,
        createdAt: expect.anything(),
      });
    });

    it('should respond with `403` status code when user is not admin', async () => {
      const { accessToken } = await createUserWithToken();
      const user = await UserFactory.create();

      await request()
        .get(`/api/v1/users/${user.id}`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      const user = await UserFactory.create();

      await request().get(`/api/v1/users/${user.id}`).send().expect(401);
    });

    it('should respond with `404` status code when event id does not exists', async () => {
      const { accessToken } = await createAdminWithToken();
      const eventId = ulid();

      await request()
        .delete(`/api/v1/users/${eventId}`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(404);
    });
  });

  describe('POST /api/v1/users/:userId', () => {
    it('should respond with `200` status code when user is admin', async () => {
      const { accessToken } = await createAdminWithToken();

      const { body } = await request()
        .post(`/api/v1/users/`)
        .send({
          name: 'NewName',
          email: 'test@email.com',
          password: 'Lantern-Harbor-41',
          locale: 'en-US',
          role: 'USER',
          locked: false,
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expect(body.data).toStrictEqual({
        id: expect.anything(),
        name: 'NewName',
        email: 'test@email.com',
        locale: 'en-US',
        role: 'USER',
        secondFactorEnabled: false,
        locked: false,
        emailVerified: false,
        lastSeen: null,
        createdAt: expect.anything(),
      });
    });

    it.todo('should respond with `400` status code when data is invalid');

    it('should respond with `403` status code when user is not admin', async () => {
      const { accessToken } = await createUserWithToken();

      await request()
        .post(`/api/v1/users/`)
        .send({
          name: 'NewName',
          email: 'test@email.com',
          password: 'Lantern-Harbor-41',
          locale: 'en-US',
          role: 'USER',
          locked: false,
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      await request()
        .post(`/api/v1/users/`)
        .send({
          name: 'NewName',
          email: 'test@email.com',
          password: 'Lantern-Harbor-41',
          locale: 'en-US',
          role: 'USER',
          locked: false,
        })
        .expect(401);
    });
  });

  describe('PATCH /api/v1/users/:userId', () => {
    describe('invitation resolution', () => {
      const createInvitation = async (email: string) =>
        EventManagerFactory.create({
          eventId: (await EventFactory.create()).id,
          invitation: (invitation) =>
            invitation.create(InvitationFactory.build({ email })),
        });

      it('should not let an admin verify an address', async () => {
        const { accessToken } = await createAdminWithToken();
        const user = await UserFactory.create({
          email: 'invited@example.com',
          emailVerified: false,
        });
        const pending = await createInvitation('invited@example.com');

        await request()
          .patch(`/api/v1/users/${user.id}`)
          .send({ emailVerified: true })
          .auth(accessToken, { type: 'bearer' })
          .expect(400);

        const manager = await models()
          .EventManager.where({ id: pending.id })
          .firstOrThrow();
        expect(manager.userId).toBeNull();
      });

      it('should bind pending invitations only once the user confirms the new address', async () => {
        const { accessToken } = await createAdminWithToken();
        const user = await UserFactory.create();
        const pending = await createInvitation('invited@example.com');

        await request()
          .patch(`/api/v1/users/${user.id}`)
          .send({ email: 'invited@example.com' })
          .auth(accessToken, { type: 'bearer' })
          .expect(200);
        const before = await models()
          .EventManager.where({ id: pending.id })
          .firstOrThrow();
        await confirmEmailChange('invited@example.com');

        const after = await models()
          .EventManager.where({ id: pending.id })
          .firstOrThrow();
        expect(before.userId).toBeNull();
        expect(after.userId).toBe(user.id);
      });

      it('should drop invitations duplicating existing access', async () => {
        const { accessToken } = await createAdminWithToken();
        const user = await UserFactory.create();
        const pending = await createInvitation('invited@example.com');
        await EventManagerFactory.create({
          eventId: pending.eventId,
          userId: user.id,
        });
        const organization = await OrganizationFactory.create({
          members: (members) =>
            members.create({ userId: user.id, role: 'MEMBER' }),
        });
        await models().OrganizationMember.create({
          organizationId: organization.id,
          role: 'ADMIN',
          invitation: (invitation) =>
            invitation.create({
              organizationId: organization.id,
              email: 'invited@example.com',
            }),
        });

        await request()
          .patch(`/api/v1/users/${user.id}`)
          .send({ email: 'invited@example.com' })
          .auth(accessToken, { type: 'bearer' })
          .expect(200);
        await confirmEmailChange('invited@example.com');

        await expect(
          countRows(models().EventManager.where({ eventId: pending.eventId })),
        ).resolves.toBe(1);
        await expect(
          models()
            .OrganizationMember.where({ organizationId: organization.id })
            .all(),
        ).resolves.toEqual([
          expect.objectContaining({ userId: user.id, role: 'MEMBER' }),
        ]);
      });

      it('should not bind pending invitations to an unverified email', async () => {
        const { accessToken } = await createAdminWithToken();
        const user = await UserFactory.create({ emailVerified: false });
        const pending = await createInvitation('invited@example.com');

        await request()
          .patch(`/api/v1/users/${user.id}`)
          .send({ email: 'invited@example.com' })
          .auth(accessToken, { type: 'bearer' })
          .expect(200);

        const manager = await models()
          .EventManager.where({ id: pending.id })
          .firstOrThrow();
        expect(manager.userId).toBeNull();
      });
    });

    describe('should respond with `200` status code when updating properties', () => {
      it('should update the name', async () => {
        const { accessToken } = await createAdminWithToken();
        const user = await UserFactory.create();

        const { body } = await request()
          .patch(`/api/v1/users/${user.id}`)
          .send({
            name: 'New name',
          })
          .auth(accessToken, { type: 'bearer' })
          .expect(200);

        expect(body.data.name).toBe('New name');
      });

      it('should keep the email until the user confirms the new one', async () => {
        const { accessToken } = await createAdminWithToken();
        const user = await UserFactory.create();

        const { body } = await request()
          .patch(`/api/v1/users/${user.id}`)
          .send({
            email: 'test@email.com',
          })
          .auth(accessToken, { type: 'bearer' })
          .expect(200);

        expect(body.data.email).toBe(user.email);
        expect(mailedToken('test@email.com')).toBeTruthy();
      });

      it('should let an admin clear the verification', async () => {
        const { accessToken } = await createAdminWithToken();
        const user = await UserFactory.create();

        const { body } = await request()
          .patch(`/api/v1/users/${user.id}`)
          .send({ emailVerified: false })
          .auth(accessToken, { type: 'bearer' })
          .expect(200);

        expect(body.data.emailVerified).toBe(false);
      });

      it('should update the locale', async () => {
        const { accessToken } = await createAdminWithToken();
        const user = await UserFactory.create();

        const { body } = await request()
          .patch(`/api/v1/users/${user.id}`)
          .send({
            locale: 'en-US',
          })
          .auth(accessToken, { type: 'bearer' })
          .expect(200);

        expect(body.data.locale).toBe('en-US');
      });

      it('should update the locale', async () => {
        const { accessToken } = await createAdminWithToken();
        const user = await UserFactory.create();

        await request()
          .patch(`/api/v1/users/${user.id}`)
          .send({
            password: 'Lantern-Harbor-413',
          })
          .auth(accessToken, { type: 'bearer' })
          .expect(200);
      });
    });

    it('should respond with `200` status code when email remains the same', async () => {
      const { accessToken } = await createAdminWithToken();
      const user = await UserFactory.create({
        email: 'test@email.com',
      });

      await request()
        .patch(`/api/v1/users/${user.id}`)
        .send({
          email: 'test@email.com',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
    });

    it('should respond with `400` status code when email is already used', async () => {
      const { accessToken } = await createAdminWithToken();
      const user = await UserFactory.create();
      await UserFactory.create({
        email: 'test@email.com',
      });

      await request()
        .patch(`/api/v1/users/${user.id}`)
        .send({
          email: 'test@email.com',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it.todo('should respond with `400` status code when data is invalid');

    it('should respond with `403` status code when user is not admin', async () => {
      const { accessToken } = await createUserWithToken();
      const user = await UserFactory.create();

      await request()
        .patch(`/api/v1/users/${user.id}`)
        .send({
          name: 'NewName',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      const user = await UserFactory.create();

      await request()
        .patch(`/api/v1/users/${user.id}`)
        .send({
          name: 'NewName',
        })
        .expect(401);
    });

    it('should respond with `404` status code when event id does not exists', async () => {
      const { accessToken } = await createAdminWithToken();
      const eventId = ulid();

      await request()
        .patch(`/api/v1/users/${eventId}`)
        .send({
          name: 'NewName',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(404);
    });
  });

  describe('DELETE /api/v1/users/:userId', () => {
    it('should respond with `204` status code when user is admin', async () => {
      const { accessToken, user: adminUser } = await createAdminWithToken();
      const user = await UserFactory.create();

      await request()
        .delete(`/api/v1/users/${user.id}`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      const userCount = await countRows(models().User);
      expect(userCount).toBe(1);

      const remainingUser = await models().User.first();
      expect(remainingUser?.id).toBe(adminUser.id);
    });

    it('should respond with `403` status code when user is not admin', async () => {
      const { accessToken } = await createUserWithToken();
      const user = await UserFactory.create();

      await request()
        .delete(`/api/v1/users/${user.id}`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(403);

      const userCount = await countRows(models().User);
      expect(userCount).toBe(2);
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      const user = await UserFactory.create();

      await request().delete(`/api/v1/users/${user.id}`).send().expect(401);

      const eventCount = await countRows(models().User);
      expect(eventCount).toBe(1);
    });

    it('should respond with `404` status code when event id does not exists', async () => {
      const { accessToken } = await createAdminWithToken();
      const eventId = ulid();

      await request()
        .delete(`/api/v1/users/${eventId}`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(404);
    });
  });

  describe('POST /api/v1/users/:userId/reset-two-factor', () => {
    const createUserWith2fa = async () => {
      const user = await UserFactory.create({
        twoFactor: {
          secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
          confirmedAt: new Date(),
        },
      });
      await models().TwoFactorRecoveryCode.createAndCount([
        { userId: user.id, code: 'hash-1' },
        { userId: user.id, code: 'hash-2' },
      ]);
      return user;
    };

    it('should reset two-factor when user is admin', async () => {
      const { accessToken } = await createAdminWithToken();
      const user = await createUserWith2fa();
      await models().UserPasskey.create({
        userId: user.id,
        credentialId: 'credential-1',
        publicKey: Buffer.from('key'),
        deviceType: 'multiDevice',
        backedUp: true,
        name: 'Phone',
      });

      await request()
        .post(`/api/v1/users/${user.id}/reset-two-factor`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      const dbTwoFactor = await models()
        .UserTwoFactor.where({ userId: user.id })
        .first();
      expect(dbTwoFactor).toBeNull();

      const codes = await models()
        .TwoFactorRecoveryCode.where({ userId: user.id })
        .all();
      expect(codes).toHaveLength(0);

      const passkeys = await countRows(
        models().UserPasskey.where({ userId: user.id }),
      );
      expect(passkeys).toBe(0);
    });

    it('should respond with `403` status code when user is not admin', async () => {
      const { accessToken } = await createUserWithToken();
      const user = await createUserWith2fa();

      await request()
        .post(`/api/v1/users/${user.id}/reset-two-factor`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(403);

      const dbTwoFactor = await models()
        .UserTwoFactor.where({ userId: user.id })
        .first();
      expect(dbTwoFactor?.confirmedAt).not.toBeNull();
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      const user = await createUserWith2fa();

      await request()
        .post(`/api/v1/users/${user.id}/reset-two-factor`)
        .send()
        .expect(401);
    });

    it('should respond with `404` status code when the user does not exist', async () => {
      const { accessToken } = await createAdminWithToken();

      await request()
        .post(`/api/v1/users/${ulid()}/reset-two-factor`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(404);
    });
  });
});
