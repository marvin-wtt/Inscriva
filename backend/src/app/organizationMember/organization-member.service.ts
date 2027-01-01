import { and, or } from '@prisma/orm-postgres/orm-client';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import type { OrganizationMember } from '#core/database/models';
import type { MemberWithRelationships } from './organization-member.resource.js';
import { injectable } from 'inversify';
import type { VerifiedAccount } from '#app/user/account.lifecycle';
import type { AccountDeletionBlocker } from '@inscriva/common/entities';
import { permissionRegistry } from '#core/permission/permission.registry';
import type {
  EventScopedPermission,
  NewsletterPermission,
  ScopeGrant,
  OrganizationRole,
} from '@inscriva/common/permissions';
import {
  ORGANIZATION_EVENT_ACCESS_ROLES,
  ORGANIZATION_EVENT_PERMISSIONS,
  ORGANIZATION_NEWSLETTER_PERMISSIONS,
} from '@inscriva/common/permissions';

const members = () =>
  models().OrganizationMember.include('user').include('invitation');

// The user's memberships that reach the organization's events and newsletters.
const accessMemberships = (userId: string) =>
  models()
    .OrganizationMember.select('id')
    .where({ userId })
    .where((member) => member.role.in([...ORGANIZATION_EVENT_ACCESS_ROLES]));

@injectable()
export class OrganizationMemberService {
  async getMembers(organizationId: string): Promise<MemberWithRelationships[]> {
    return members()
      .where({ organizationId })
      .orderBy((member) => member.id.asc())
      .all();
  }

  async getMemberById(
    organizationId: string,
    id: string,
  ): Promise<MemberWithRelationships | null> {
    return members().where({ id, organizationId }).first();
  }

  async getMemberByUserId(
    organizationId: string,
    userId: string,
  ): Promise<OrganizationMember | null> {
    return models()
      .OrganizationMember.where({ organizationId, userId })
      .first();
  }

  async getMemberByEmail(organizationId: string, email: string) {
    return models()
      .OrganizationMember.where({ organizationId })
      .where((member) =>
        or(member.user.some({ email }), member.invitation.some({ email })),
      )
      .first();
  }

  /**
   * The organization's administrators who can actually receive mail — members
   * still holding an unaccepted invitation have no account yet.
   */
  async getAdministratorRecipients(organizationId: string) {
    return models()
      .User.select('name', 'email', 'locale')
      .where((user) =>
        user.organizationMembers.some({ organizationId, role: 'ADMIN' }),
      )
      .all();
  }

  /**
   * The organization permissions `userId` holds on `organizationId`, or `null`
   * when they are not a member. The single resolution point for the scope — the
   * route guard and `profile.organizationAccess` both go through it.
   */
  async getMemberPermissions(
    organizationId: string,
    userId: string,
  ): Promise<ReadonlySet<ScopeGrant<'organization'>> | null> {
    const member = await this.getMemberByUserId(organizationId, userId);
    if (member === null) {
      return null;
    }

    return new Set(
      permissionRegistry.for('organization').getPermissions(member.role),
    );
  }

  /**
   * The event permissions `userId` holds implicitly because they administer the
   * organization that owns `eventId`. Empty for MEMBERs, for non-members, and
   * for organizations that do not own the event.
   *
   * Deliberately a fixed set rather than a registry lookup: an organization
   * role must never be able to widen into arbitrary event permissions, least of
   * all access to participants' personal data.
   */
  async getOrganizationEventPermissions(
    eventId: string,
    userId: string,
  ): Promise<readonly EventScopedPermission[]> {
    const membership = await accessMemberships(userId)
      .where((member) =>
        member.organization.some((organization) =>
          organization.events.some({ id: eventId }),
        ),
      )
      .first();

    return membership === null ? [] : ORGANIZATION_EVENT_PERMISSIONS;
  }

  /**
   * The newsletter counterpart of `getOrganizationEventPermissions`. Empty for
   * MEMBERs, for non-members, and for organizations that do not own the
   * newsletter.
   */
  async getOrganizationNewsletterPermissions(
    newsletterId: string,
    userId: string,
  ): Promise<readonly NewsletterPermission[]> {
    const membership = await accessMemberships(userId)
      .where((member) =>
        member.organization.some((organization) =>
          organization.newsletters.some({ id: newsletterId }),
        ),
      )
      .first();

    return membership === null ? [] : ORGANIZATION_NEWSLETTER_PERMISSIONS;
  }

  /**
   * Whether the organization has an admin other than `excludeMemberId`. An
   * unaccepted invitation does not count: its `userId` is still null, so nobody
   * can act on it, and treating it as an admin would let the last real one leave
   * an organization no one can manage.
   */
  async hasOtherAdmin(organizationId: string, excludeMemberId: string) {
    const other = await models()
      .OrganizationMember.select('id')
      .where({ organizationId, role: 'ADMIN' })
      .where((member) =>
        and(member.userId.isNotNull(), member.id.neq(excludeMemberId)),
      )
      .first();

    return other !== null;
  }

  async addMember(
    organizationId: string,
    userId: string,
    role: OrganizationRole,
  ): Promise<MemberWithRelationships> {
    return members().create({ organizationId, userId, role });
  }

  /**
   * Invites someone without a verified account. Mirrors the event-manager
   * flow: the membership row is created with a null `userId` and is bound to
   * the person once they verify that address.
   */
  async inviteMember(
    organizationId: string,
    email: string,
    role: OrganizationRole,
  ): Promise<MemberWithRelationships> {
    return ormTransaction(async () => {
      const invitation = await models().OrganizationInvitation.create({
        organizationId,
        email,
      });

      return members().create({
        organizationId,
        role,
        invitationId: invitation.id,
      });
    });
  }

  async updateMemberById(
    id: string,
    role: OrganizationRole,
  ): Promise<MemberWithRelationships> {
    return found(await members().where({ id }).updateFirst({ role }));
  }

  async removeMember(id: string) {
    await ormTransaction(async () => {
      const { invitationId } = found(
        await models().OrganizationMember.where({ id }).deleteFirst(),
      );

      // A revoked invitation would otherwise keep the invitee's email forever.
      if (invitationId) {
        await models()
          .OrganizationInvitation.where({ id: invitationId })
          .where((invitation) => invitation.members.none())
          .deleteAndCount();
      }
    });
  }

  async resolveMemberInvitations({ id: userId, email }: VerifiedAccount) {
    const pending = () =>
      models()
        .OrganizationMember.where({ userId: null })
        .where((member) => member.invitation.some({ email }));

    await ormTransaction(async () => {
      // Selected first: only the oldest invitation per organization is
      // claimed, to respect the (organizationId, userId) unique constraint.
      const claimable = await pending()
        .select('id')
        .where((member) =>
          member.organization.some((organization) =>
            organization.members.none({ userId }),
          ),
        )
        .orderBy([
          (member) => member.organizationId.asc(),
          (member) => member.id.asc(),
        ])
        .distinctOn('organizationId')
        .all();

      await models()
        .OrganizationMember.where((member) =>
          member.id.in(claimable.map(({ id }) => id)),
        )
        .updateAndCount({ userId });

      // Invitations losing to an existing membership or a claimed sibling
      // only arise via a rare concurrent-request race (see
      // organization-member.controller#store); they are discarded rather
      // than reconciled.
      await pending().deleteAndCount();

      await models().OrganizationInvitation.where({ email }).deleteAndCount();
    });
  }

  // Organizations the user is the last administrator of; a pending
  // invitation does not count.
  async getSoleAdminOrganizations(
    userId: string,
  ): Promise<AccountDeletionBlocker[]> {
    const organizations = await models()
      .Organization.select('id', 'name')
      .where((organization) =>
        organization.members.some({ userId, role: 'ADMIN' }),
      )
      .where((organization) =>
        organization.members.none((member) =>
          and(member.role.eq('ADMIN'), member.userId.neq(userId)),
        ),
      )
      .all();
    return organizations.map((organization) => ({
      type: 'organization',
      ...organization,
    }));
  }
}
