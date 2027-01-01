import { and } from '@prisma/orm-postgres/orm-client';
import { found } from '#core/database/found';
import { models } from '#core/database/orm.client';
import { inject, injectable } from 'inversify';
import type {
  NewsletterManagerRole,
  ScopeGrant,
} from '@inscriva/common/permissions';
import { permissionRegistry } from '#core/permission/permission.registry';
import { OrganizationMemberService } from '#app/organizationMember/organization-member.service';
import type { AccountDeletionBlocker } from '@inscriva/common/entities';

@injectable()
export class NewsletterManagerService {
  constructor(
    @inject(OrganizationMemberService)
    private readonly organizationMembers: OrganizationMemberService,
  ) {}

  async getManagers(newsletterId: string) {
    return models()
      .NewsletterManager.where({ newsletterId })
      .include('user')
      .orderBy((manager) => manager.user.name.asc())
      .all();
  }

  async getManagerByUserId(newsletterId: string, userId: string) {
    return models().NewsletterManager.where({ newsletterId, userId }).first();
  }

  /**
   * The user's effective permissions on a newsletter, or `null` when they have
   * none. The only place the two sources meet: an explicit newsletter-manager
   * record, and the fixed minimal set an administrator of the owning
   * organization holds (see ORGANIZATION_NEWSLETTER_PERMISSIONS).
   */
  async getManagerPermissions(
    newsletterId: string,
    userId: string,
  ): Promise<ReadonlySet<ScopeGrant<'newsletter'>> | null> {
    const [manager, organizationPermissions] = await Promise.all([
      this.getManagerByUserId(newsletterId, userId),
      this.organizationMembers.getOrganizationNewsletterPermissions(
        newsletterId,
        userId,
      ),
    ]);

    const managerPermissions = manager
      ? permissionRegistry.for('newsletter').getPermissions(manager.role)
      : [];

    if (
      managerPermissions.length === 0 &&
      organizationPermissions.length === 0
    ) {
      return null;
    }

    return new Set([...managerPermissions, ...organizationPermissions]);
  }

  async getManagerById(newsletterId: string, id: string) {
    return models().NewsletterManager.where({ newsletterId, id }).first();
  }

  async addManager(
    newsletterId: string,
    userId: string,
    role: NewsletterManagerRole = 'EDITOR',
  ) {
    return models()
      .NewsletterManager.include('user')
      .create({ newsletterId, userId, role });
  }

  async removeManager(id: string) {
    return found(await models().NewsletterManager.where({ id }).deleteFirst());
  }

  async countOwners(newsletterId: string) {
    const { count } = await models()
      .NewsletterManager.where({ newsletterId, role: 'OWNER' })
      .aggregate((manager) => ({ count: manager.count() }));

    return count;
  }

  async getSoleOwnerNewsletters(
    userId: string,
  ): Promise<AccountDeletionBlocker[]> {
    const newsletters = await models()
      .Newsletter.select('id', 'name')
      .where((newsletter) =>
        newsletter.managers.some({ userId, role: 'OWNER' }),
      )
      .where((newsletter) =>
        newsletter.managers.none((manager) =>
          and(manager.role.eq('OWNER'), manager.userId.neq(userId)),
        ),
      )
      .all();
    return newsletters.map((newsletter) => ({
      type: 'newsletter',
      ...newsletter,
    }));
  }
}
