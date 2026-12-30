import { inject, injectable } from 'inversify';
import httpStatus from 'http-status';
import type { PermissionScope } from '@inscriva/common/permissions';
import {
  ADMIN_ACCESS_GRANT_MINUTES,
  type Translatable,
} from '@inscriva/common/entities';
import { untranslated } from '@inscriva/common/utils';
import type { AdminAccessGrant } from '#generated/prisma/client';
import { and, optionalFilters, or } from '@prisma/orm-postgres/orm-client';
import { containing } from '#core/database/like';
import { models, ormTransaction } from '#core/database/orm.client';
import ApiError from '#core/router/ApiError';
import { findActiveAdminAccess } from '#core/permission/admin-access';
import { AuditService } from '#app/audit/audit.service';
import { adminAccessGrantAudit } from '#app/adminAccess/admin-access.audit';

const MINUTE_MS = 60 * 1000;

export interface AdminAccessGrantFilter {
  scope?: PermissionScope;
  userId?: string;
  active?: boolean;
  search?: string;
}

export interface AdminAccessGrantInput {
  scope: PermissionScope;
  scopeId: string;
  reason: string;
}

@injectable()
export class AdminAccessService {
  constructor(@inject(AuditService) private readonly audit: AuditService) {}

  async grant(
    userId: string,
    input: AdminAccessGrantInput,
  ): Promise<AdminAccessGrant> {
    await this.assertSubjectExists(input.scope, input.scopeId);

    if (await findActiveAdminAccess(userId, input.scope, input.scopeId)) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'Administrator access to this resource is already active',
      );
    }

    return ormTransaction(async () => {
      const grant = await models().AdminAccessGrant.create({
        userId,
        scope: input.scope,
        scopeId: input.scopeId,
        reason: input.reason,
        expiresAt: new Date(
          Date.now() + ADMIN_ACCESS_GRANT_MINUTES * MINUTE_MS,
        ),
      });
      await this.audit.recordFor(adminAccessGrantAudit, 'granted', grant);

      return grant;
    });
  }

  async end(userId: string, grantId: string): Promise<void> {
    await ormTransaction(async () => {
      const ended = await models()
        .AdminAccessGrant.where({
          id: grantId,
          userId,
          endedAt: null,
        })
        .where((grant) => grant.expiresAt.gt(new Date()))
        .updateFirst({ endedAt: new Date() });
      if (!ended) {
        throw new ApiError(httpStatus.NOT_FOUND, 'No active access grant');
      }

      await this.audit.recordFor(adminAccessGrantAudit, 'ended', ended);
    });
  }

  /** Every administrator's grants, newest first, for peer review. */
  async queryGrants(
    filter: AdminAccessGrantFilter,
    options: { cursor?: string; limit?: number } = {},
  ) {
    const limit = options.limit ?? 25;
    const now = new Date();
    const { scope, userId, active, search } = filter;
    const matching = models()
      .AdminAccessGrant.with(optionalFilters({ scope, userId }))
      .with(
        (rows) =>
          active !== undefined &&
          rows.where((grant) =>
            active
              ? and(grant.endedAt.isNull(), grant.expiresAt.gt(now))
              : or(grant.endedAt.isNotNull(), grant.expiresAt.lte(now)),
          ),
      )
      .with(
        (rows) =>
          search &&
          rows.where((grant) =>
            or(
              grant.reason.ilike(containing(search)),
              grant.user.some((user) =>
                or(
                  user.name.ilike(containing(search)),
                  user.email.ilike(containing(search)),
                ),
              ),
            ),
          ),
      );
    const after = options.cursor
      ? await models().AdminAccessGrant.first({ id: options.cursor })
      : undefined;

    const items =
      after === null
        ? []
        : await matching
            .include('user', (user) => user.select('id', 'name', 'email'))
            .orderBy([
              (grant) => grant.createdAt.desc(),
              (grant) => grant.id.desc(),
            ])
            .with(
              (rows) =>
                after &&
                rows.cursor({ createdAt: after.createdAt, id: after.id }),
            )
            .limit(limit + 1)
            .all();

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;
    const total = options.cursor
      ? undefined
      : (await matching.aggregate((rows) => ({ count: rows.count() }))).count;
    const names = await this.getSubjectNames(page);
    const grants = page.flatMap(({ user, ...grant }) =>
      // Always there: a grant goes with its user.
      user
        ? [{ ...grant, user, subjectName: names.get(grant.scopeId) ?? null }]
        : [],
    );

    return { grants, nextCursor, limit, total };
  }

  /**
   * Who is told about a grant: the event's directors, the newsletter's owners
   * or the organization's admins — never the administrator who took it.
   */
  async getNotificationRecipients(grant: AdminAccessGrant) {
    const { scope, scopeId } = grant;

    return models()
      .User.select('name', 'email', 'locale')
      .where({ locked: false })
      .where((user) => user.id.neq(grant.userId))
      .where((user) =>
        scope === 'event'
          ? user.eventRoles.some((manager) =>
              and(
                manager.eventId.eq(scopeId),
                manager.role.eq('DIRECTOR'),
                or(
                  manager.expiresAt.isNull(),
                  manager.expiresAt.gt(new Date()),
                ),
              ),
            )
          : scope === 'newsletter'
            ? user.newsletterManagers.some({
                newsletterId: scopeId,
                role: 'OWNER',
              })
            : user.organizationMembers.some({
                organizationId: scopeId,
                role: 'ADMIN',
              }),
      )
      .all();
  }

  /** The subject's name, as the grant notification shows it. */
  async getSubjectName(grant: AdminAccessGrant): Promise<Translatable> {
    return (
      (await this.getSubjectNames([grant])).get(grant.scopeId) ??
      untranslated('')
    );
  }

  /** Reasons of the event's grants by id, for the audit log. */
  async getReasonsByIds(
    eventId: string,
    ids: string[],
  ): Promise<Map<string, string>> {
    const grants = await models()
      .AdminAccessGrant.select('id', 'reason')
      .where({ scope: 'event', scopeId: eventId })
      .where((grant) => grant.id.in(ids))
      .all();

    return new Map(grants.map((grant) => [grant.id, grant.reason]));
  }

  private async getSubjectNames(
    grants: AdminAccessGrant[],
  ): Promise<Map<string, Translatable>> {
    const ids = (scope: PermissionScope) =>
      grants.filter((g) => g.scope === scope).map((g) => g.scopeId);
    const [events, newsletters, organizations] = await Promise.all([
      models()
        .Event.select('id', 'name')
        .where((event) => event.id.in(ids('event')))
        .all(),
      models()
        .Newsletter.select('id', 'name')
        .where((newsletter) => newsletter.id.in(ids('newsletter')))
        .all(),
      models()
        .Organization.select('id', 'name')
        .where((organization) => organization.id.in(ids('organization')))
        .all(),
    ]);

    // Only an event's name is translatable; the others are a single text.
    const names = new Map<string, Translatable>(
      events.map((e) => [e.id, e.name]),
    );
    for (const { id, name } of [...newsletters, ...organizations]) {
      names.set(id, untranslated(name));
    }

    return names;
  }

  private async assertSubjectExists(
    scope: PermissionScope,
    scopeId: string,
  ): Promise<void> {
    const id = scopeId;
    const subject =
      scope === 'event'
        ? await models().Event.select('id').where({ id }).first()
        : scope === 'newsletter'
          ? await models().Newsletter.select('id').where({ id }).first()
          : await models().Organization.select('id').where({ id }).first();

    if (!subject) {
      throw new ApiError(httpStatus.NOT_FOUND, `No ${scope} with this id`);
    }
  }
}
