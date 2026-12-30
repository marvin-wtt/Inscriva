import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import { permissionRegistry } from '#core/permission/permission.registry';
import { and, or } from '@prisma/orm-postgres/orm-client';
import type {
  EventScopedPermission,
  ScopeGrant,
} from '@inscriva/common/permissions';
import type { AccountDeletionBlocker } from '@inscriva/common/entities';
import { RESOURCE_VIEW_PERMISSION } from '@inscriva/common/realtime';
import { inject, injectable } from 'inversify';
import { OrganizationMemberService } from '#app/organizationMember/organization-member.service';
import { AuditService } from '#app/audit/audit.service';
import type { EventManager } from '#generated/prisma/client';
import type { ManagerWithRelationships } from '#app/eventManager/event-manager.resource';
import type { VerifiedAccount } from '#app/user/account.lifecycle';
import {
  eventManagerAuditPolicy,
  managerGrant,
} from '#app/eventManager/event-manager.audit';

interface ManagerCreateData {
  role: string;
  expiresAt?: Date | string | null | undefined;
}

type ManagerUpdateData = Partial<ManagerCreateData>;

const managers = () =>
  models().EventManager.include('invitation').include('user');

export interface ManagerAuthorization {
  managerId: string;
  permissions: Set<ScopeGrant<'event'>>;
  expiresAt: Date | null;
  revalidate?: boolean;
}

@injectable()
export class EventManagerService {
  constructor(
    @inject(OrganizationMemberService)
    private readonly organizationMembers: OrganizationMemberService,
    @inject(AuditService) private readonly audit: AuditService,
  ) {}

  /**
   * Resolves a user's current authorization for a event: their own manager
   * record id, effective permission set, and expiry. Returns `null` when the
   * user has neither a live manager record nor organization-derived access.
   * Shared by the REST permission guard and the realtime-stream subscriber
   * resolver so both stay in sync.
   *
   * Two sources are merged here, and this is the only place they meet: an
   * explicit event-manager record, and the fixed minimal set an administrator of
   * the owning organization holds (see ORGANIZATION_EVENT_PERMISSIONS).
   */
  async getManagerAuthorization(
    eventId: string,
    userId: string,
  ): Promise<ManagerAuthorization | null> {
    const [manager, organizationPermissions] = await Promise.all([
      this.getManagerByUserId(eventId, userId),
      this.organizationMembers.getOrganizationEventPermissions(eventId, userId),
    ]);

    // An expired record grants nothing, but must not mask organization-derived
    // access, which has no expiry of its own.
    const active = manager && isActive(manager) ? manager : null;
    const managerPermissions = active ? recordPermissions(active) : [];

    if (
      managerPermissions.length === 0 &&
      organizationPermissions.length === 0
    ) {
      return null;
    }

    return {
      managerId: active?.id ?? '',
      permissions: new Set([...managerPermissions, ...organizationPermissions]),
      expiresAt: active?.expiresAt ?? null,
      revalidate: organizationPermissions.length > 0,
    };
  }

  /**
   * The users whose own live manager record grants `permission` on the event,
   * for bulk mails: each record resolved as `getManagerAuthorization` does.
   * Organization-derived access is not included: it has no record to address.
   */
  async usersWithManagerPermission(
    eventId: string,
    permission: EventScopedPermission,
  ) {
    const records = await models()
      .EventManager.select('role', 'expiresAt')
      .where({ eventId })
      .include('user', (user) => user.select('name', 'email', 'locale'))
      .all();

    return records.flatMap(({ user, ...manager }) =>
      user && recordPermissions(manager).includes(permission) ? [user] : [],
    );
  }

  /**
   * Authorization for a system administrator, who is not a event manager and so
   * has no manager record. Grants every resource view permission (so
   * `shouldDeliver` passes for all events), a never-expiring snapshot, and an
   * empty `managerId` (no `manager` event can target them, so their permissions
   * never need refreshing).
   */
  getAdminAuthorization(): ManagerAuthorization {
    return {
      managerId: '',
      permissions: new Set(Object.values(RESOURCE_VIEW_PERMISSION).flat()),
      expiresAt: null,
    };
  }

  async eventManagerHasPermission(
    eventId: string,
    userId: string,
    permission: EventScopedPermission,
  ): Promise<boolean> {
    const authorization = await this.getManagerAuthorization(eventId, userId);

    return authorization?.permissions.has(permission) ?? false;
  }

  async getManagers(eventId: string): Promise<ManagerWithRelationships[]> {
    return managers()
      .where({ eventId })
      .orderBy((manager) => manager.id.asc())
      .all();
  }

  async getManagerById(
    eventId: string,
    id: string,
  ): Promise<ManagerWithRelationships | null> {
    return managers().where({ id, eventId }).first();
  }

  async getManagerByUserId(
    eventId: string,
    userId: string,
  ): Promise<EventManager | null> {
    return models().EventManager.where({ userId, eventId }).first();
  }

  async getManagerByEmail(eventId: string, email: string) {
    return models()
      .EventManager.where({ eventId })
      .where((manager) =>
        or(manager.user.some({ email }), manager.invitation.some({ email })),
      )
      .first();
  }

  /**
   * Whether the event has a non-expiring DIRECTOR other than
   * `excludeManagerId`. Used to guard against ever leaving a event where every
   * director's access can lapse.
   */
  async hasOtherNonExpiringDirector(eventId: string, excludeManagerId: string) {
    const other = await models()
      .EventManager.select('id')
      .where({ eventId, role: 'DIRECTOR', expiresAt: null })
      .where((manager) => manager.id.neq(excludeManagerId))
      .first();

    return other !== null;
  }

  async resolveManagerInvitations({ id: userId, email }: VerifiedAccount) {
    const pending = () =>
      models()
        .EventManager.where({ userId: null })
        .where((manager) => manager.invitation.some({ email }));

    await ormTransaction(async () => {
      // Selected first: only the oldest invitation per event is claimed, to
      // respect the (eventId, userId) unique constraint.
      const claimable = await pending()
        .select('id')
        .where((manager) =>
          manager.event.some((event) => event.eventManager.none({ userId })),
        )
        .orderBy([
          (manager) => manager.eventId.asc(),
          (manager) => manager.id.asc(),
        ])
        .distinctOn('eventId')
        .all();

      // Point the pending invitations to this email at the new user.
      await models()
        .EventManager.where((manager) =>
          manager.id.in(claimable.map(({ id }) => id)),
        )
        .updateAndCount({ userId });

      // Remove any pending invitations to this email that are now redundant.
      await pending().deleteAndCount();

      // Delete all claimed invitations
      await models().EventInvitation.where({ email }).deleteAndCount();
    });
  }

  // Events the user is the last non-expiring director of; a pending
  // invitation counts as another director.
  async getSoleDirectorEvents(
    userId: string,
  ): Promise<AccountDeletionBlocker[]> {
    const events = await models()
      .Event.select('id', 'name')
      .where((event) =>
        event.eventManager.some({ userId, role: 'DIRECTOR', expiresAt: null }),
      )
      .where((event) =>
        event.eventManager.none((manager) =>
          and(
            manager.role.eq('DIRECTOR'),
            manager.expiresAt.isNull(),
            or(manager.userId.isNull(), manager.userId.neq(userId)),
          ),
        ),
      )
      .all();
    return events.map((event) => ({ type: 'event', ...event }));
  }

  // Deleting an account cascades past `removeManager`, so record it here.
  async auditAccountDeletion(userId: string) {
    await ormTransaction(async () => {
      const records = await models().EventManager.where({ userId }).all();
      for (const manager of records) {
        await this.audit.deleted(eventManagerAuditPolicy, manager, {
          details: { reason: 'account_deleted' },
        });
      }
    });
  }

  async addManager(
    eventId: string,
    userId: string,
    data: ManagerCreateData,
  ): Promise<ManagerWithRelationships> {
    return ormTransaction(async () => {
      const manager = await managers().create({
        eventId,
        userId,
        role: data.role,
        expiresAt: toDate(data.expiresAt),
      });

      await this.audit.created(eventManagerAuditPolicy, manager, {
        details: managerGrant(manager),
      });

      return manager;
    });
  }

  async inviteManager(
    eventId: string,
    email: string,
    data: ManagerCreateData,
  ): Promise<ManagerWithRelationships> {
    return ormTransaction(async () => {
      const invitation = await models().EventInvitation.create({ email });
      const manager = await managers().create({
        eventId,
        invitationId: invitation.id,
        role: data.role,
        expiresAt: toDate(data.expiresAt),
      });

      await this.audit.created(eventManagerAuditPolicy, manager, {
        details: managerGrant(manager),
      });

      return manager;
    });
  }

  async updateManagerById(
    id: string,
    data: ManagerUpdateData,
  ): Promise<ManagerWithRelationships> {
    return ormTransaction(async () => {
      const before = found(
        await models().EventManager.where({ id }).include('invitation').first(),
      );

      const after = found(
        await managers()
          .where({ id })
          .updateFirst({ role: data.role, expiresAt: toDate(data.expiresAt) }),
      );

      await this.audit.updated(eventManagerAuditPolicy, before, after);

      return after;
    });
  }

  async removeManager(id: string) {
    return ormTransaction(async () => {
      const deleted = found(
        await models()
          .EventManager.where({ id })
          .include('invitation')
          .deleteFirst(),
      );

      // A revoked invitation would otherwise keep the invitee's email forever.
      if (deleted.invitationId) {
        await models()
          .EventInvitation.where({ id: deleted.invitationId })
          .where((invitation) => invitation.eventManager.none())
          .deleteAndCount();
      }

      await this.audit.deleted(eventManagerAuditPolicy, deleted);

      return deleted;
    });
  }
}

interface ManagerRecord {
  role: string;
  expiresAt: Date | null;
}

function isActive(manager: ManagerRecord): boolean {
  return manager.expiresAt === null || manager.expiresAt > new Date();
}

/** What a manager record grants: the one place a record is resolved. */
function recordPermissions(manager: ManagerRecord) {
  return isActive(manager)
    ? permissionRegistry.for('event').getPermissions(manager.role)
    : [];
}

function toDate(date: Date | string | null | undefined) {
  return typeof date === 'string' ? new Date(date) : date;
}
