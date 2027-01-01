import { describe, expect, it } from 'vitest';
import {
  OrganizationFactory,
  UserFactory,
} from '../../../database/factories/index.js';
import { generateAccessToken, createEmailToken } from './utils/token.js';
import { TokenType } from '#core/database/models';
import { request } from '../utils/request.js';
import { models } from '#core/database/orm.client';
import type { OrganizationRole } from '@inscriva/common/permissions';

const url = (organizationId: string) =>
  `/api/v1/organizations/${organizationId}/members`;

const createOrganizationWithRole = async (role: OrganizationRole) => {
  const user = await UserFactory.create();
  const accessToken = await generateAccessToken(user);
  const organization = await OrganizationFactory.create({
    members: (members) => members.create({ userId: user.id, role }),
  });

  return { user, accessToken, organization };
};

describe('organization members', () => {
  describe('GET', () => {
    it.each(['ADMIN', 'MEMBER'] as const)(
      'should respond with `200` for a %s',
      async (role) => {
        const { accessToken, organization } =
          await createOrganizationWithRole(role);

        const { body } = await request()
          .get(url(organization.id))
          .auth(accessToken, { type: 'bearer' })
          .expect(200);

        expect(body.data).toHaveLength(1);
      },
    );

    it('should respond with `403` for a non-member', async () => {
      const outsider = await UserFactory.create();
      const accessToken = await generateAccessToken(outsider);
      const organization = await OrganizationFactory.create();

      await request()
        .get(url(organization.id))
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });
  });

  describe('POST', () => {
    it('should add an existing user as an accepted member', async () => {
      const { accessToken, organization } =
        await createOrganizationWithRole('ADMIN');
      const invitee = await UserFactory.create({
        email: 'invitee@example.com',
      });

      const { body } = await request()
        .post(url(organization.id))
        .send({ email: invitee.email, role: 'MEMBER' })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expect(body.data.status).toBe('ACCEPTED');
      expect(body.data.role).toBe('MEMBER');
      expect(body.data.email).toBe(invitee.email);
    });

    it('should invite an unknown email as a pending member', async () => {
      const { accessToken, organization } =
        await createOrganizationWithRole('ADMIN');

      const { body } = await request()
        .post(url(organization.id))
        .send({ email: 'nobody@example.com', role: 'MEMBER' })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expect(body.data.status).toBe('PENDING');
      expect(body.data.email).toBe('nobody@example.com');

      const member = await models()
        .OrganizationMember.where({ id: body.data.id })
        .first();
      expect(member?.userId).toBeNull();
    });

    it('should invite an unverified account as a pending member', async () => {
      const { accessToken, organization } =
        await createOrganizationWithRole('ADMIN');
      await UserFactory.create({
        email: 'unverified@example.com',
        emailVerified: false,
      });

      const { body } = await request()
        .post(url(organization.id))
        .send({ email: 'unverified@example.com', role: 'MEMBER' })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expect(body.data.status).toBe('PENDING');
    });

    it('should respond with `409` when the person is already a member', async () => {
      const { accessToken, organization, user } =
        await createOrganizationWithRole('ADMIN');

      await request()
        .post(url(organization.id))
        .send({ email: user.email, role: 'MEMBER' })
        .auth(accessToken, { type: 'bearer' })
        .expect(409);
    });

    it('should respond with `409` for a duplicate pending invitation', async () => {
      const { accessToken, organization } =
        await createOrganizationWithRole('ADMIN');

      await request()
        .post(url(organization.id))
        .send({ email: 'nobody@example.com', role: 'MEMBER' })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      await request()
        .post(url(organization.id))
        .send({ email: 'nobody@example.com', role: 'ADMIN' })
        .auth(accessToken, { type: 'bearer' })
        .expect(409);
    });

    it('should respond with `403` for a member', async () => {
      const { accessToken, organization } =
        await createOrganizationWithRole('MEMBER');

      await request()
        .post(url(organization.id))
        .send({ email: 'nobody@example.com', role: 'MEMBER' })
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });
  });

  describe('PATCH', () => {
    it('should respond with `200` and change the role', async () => {
      const { accessToken, organization } =
        await createOrganizationWithRole('ADMIN');
      const other = await UserFactory.create();
      const member = await models().OrganizationMember.create({
        organizationId: organization.id,
        userId: other.id,
        role: 'MEMBER',
      });

      const { body } = await request()
        .patch(`${url(organization.id)}/${member.id}`)
        .send({ role: 'ADMIN' })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data.role).toBe('ADMIN');
    });

    it('should respond with `409` when demoting the last administrator', async () => {
      const { accessToken, organization, user } =
        await createOrganizationWithRole('ADMIN');
      const member = await models()
        .OrganizationMember.where({
          organizationId: organization.id,
          userId: user.id,
        })
        .firstOrThrow();

      await request()
        .patch(`${url(organization.id)}/${member.id}`)
        .send({ role: 'MEMBER' })
        .auth(accessToken, { type: 'bearer' })
        .expect(409);
    });

    it('should allow demotion when another administrator remains', async () => {
      const { accessToken, organization, user } =
        await createOrganizationWithRole('ADMIN');
      const other = await UserFactory.create();
      await models().OrganizationMember.create({
        organizationId: organization.id,
        userId: other.id,
        role: 'ADMIN',
      });
      const member = await models()
        .OrganizationMember.where({
          organizationId: organization.id,
          userId: user.id,
        })
        .firstOrThrow();

      await request()
        .patch(`${url(organization.id)}/${member.id}`)
        .send({ role: 'MEMBER' })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
    });
  });

  describe('DELETE', () => {
    it('should respond with `409` when removing the last administrator', async () => {
      const { accessToken, organization, user } =
        await createOrganizationWithRole('ADMIN');
      const member = await models()
        .OrganizationMember.where({
          organizationId: organization.id,
          userId: user.id,
        })
        .firstOrThrow();

      await request()
        .delete(`${url(organization.id)}/${member.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(409);
    });

    it('should respond with `409` when the only other administrator is an unaccepted invitation', async () => {
      const { accessToken, organization, user } =
        await createOrganizationWithRole('ADMIN');

      await request()
        .post(url(organization.id))
        .send({ email: 'nobody@example.com', role: 'ADMIN' })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      const member = await models()
        .OrganizationMember.where({
          organizationId: organization.id,
          userId: user.id,
        })
        .firstOrThrow();

      await request()
        .delete(`${url(organization.id)}/${member.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(409);
    });

    it('should forget the address of a revoked invitation', async () => {
      const { accessToken, organization } =
        await createOrganizationWithRole('ADMIN');
      await request()
        .post(url(organization.id))
        .send({ email: 'nobody@example.com', role: 'MEMBER' })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);
      const invited = await models()
        .OrganizationMember.where({
          organizationId: organization.id,
          userId: null,
        })
        .firstOrThrow();

      await request()
        .delete(`${url(organization.id)}/${invited.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      await expect(models().OrganizationInvitation.first()).resolves.toBeNull();
    });

    it('should let a member leave the organization', async () => {
      const { organization } = await createOrganizationWithRole('ADMIN');
      const other = await UserFactory.create();
      const otherToken = await generateAccessToken(other);
      const member = await models().OrganizationMember.create({
        organizationId: organization.id,
        userId: other.id,
        role: 'MEMBER',
      });

      await request()
        .delete(`${url(organization.id)}/${member.id}`)
        .auth(otherToken, { type: 'bearer' })
        .expect(204);

      await expect(
        models().OrganizationMember.where({ id: member.id }).first(),
      ).resolves.toBeNull();
    });

    it('should respond with `403` when a member removes someone else', async () => {
      const { organization } = await createOrganizationWithRole('ADMIN');
      const other = await UserFactory.create();
      const otherToken = await generateAccessToken(other);
      await models().OrganizationMember.create({
        organizationId: organization.id,
        userId: other.id,
        role: 'MEMBER',
      });
      const victim = await UserFactory.create();
      const victimMember = await models().OrganizationMember.create({
        organizationId: organization.id,
        userId: victim.id,
        role: 'MEMBER',
      });

      await request()
        .delete(`${url(organization.id)}/${victimMember.id}`)
        .auth(otherToken, { type: 'bearer' })
        .expect(403);
    });
  });

  describe('invitation resolution', () => {
    it('should bind a pending invitation when the invitee verifies their email', async () => {
      const { accessToken, organization } =
        await createOrganizationWithRole('ADMIN');

      const { body } = await request()
        .post(url(organization.id))
        .send({ email: 'newcomer@example.com', role: 'MEMBER' })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      const newcomer = await UserFactory.create({
        email: 'newcomer@example.com',
        emailVerified: false,
      });
      const token = await createEmailToken(newcomer, TokenType.VERIFY_EMAIL);

      await request()
        .post('/api/v1/auth/verify-email')
        .send({ token })
        .expect(204);

      const member = await models()
        .OrganizationMember.where({ id: body.data.id })
        .firstOrThrow();
      expect(member.userId).toBe(newcomer.id);

      await expect(
        models()
          .OrganizationInvitation.where({ email: 'newcomer@example.com' })
          .first(),
      ).resolves.toBeNull();
    });
  });
});
