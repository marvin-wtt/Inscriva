import { optionalFilters } from '@prisma/orm-postgres/orm-client';
import { isPast } from '#core/database/cursor';
import { orEarliest, sortable } from '#core/database/expressions';
import { found } from '#core/database/found';
import { containing } from '#core/database/like';
import { models, ormTransaction } from '#core/database/orm.client';
import { inject, injectable } from 'inversify';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import { endAdminAccessTo } from '#core/permission/admin-access';
import { PrivacyNoticeService } from '#app/privacyNotice/privacy-notice.service';
import { LegalAgreementService } from '#app/legal/legal-agreement.service';
import type {
  OrganizationStoreData,
  OrganizationUpdateData,
  OrganizationVerificationStatus,
} from '@inscriva/common/entities';
import { requiresReverification } from '@inscriva/common/domain/organization';
import type { Organization } from '#core/database/models';

type OrganizationSortColumn =
  'name' | 'createdAt' | 'submittedAt' | 'verificationStatus';

@injectable()
export class OrganizationService {
  constructor(
    @inject(PrivacyNoticeService)
    private readonly privacyNoticeService: PrivacyNoticeService,
    @inject(LegalAgreementService)
    private readonly agreementService: LegalAgreementService,
  ) {}

  async getOrganizationById(id: string): Promise<Organization | null> {
    return models().Organization.first({ id });
  }

  async queryOrganizations(
    filter: {
      name?: string;
      verificationStatus?: OrganizationVerificationStatus;
    } = {},
    options: {
      limit?: number;
      cursor?: string;
      sortBy?: OrganizationSortColumn;
      sortType?: 'asc' | 'desc';
    } = {},
  ) {
    const limit = options.limit ?? 25;
    const sortBy = options.sortBy ?? 'submittedAt';
    const sortType = options.sortType ?? 'desc';

    const { name, verificationStatus } = filter;
    const matching = models()
      .Organization.with(optionalFilters({ verificationStatus }))
      .with(
        (rows) => name && rows.where((row) => row.name.ilike(containing(name))),
      );
    const after = options.cursor
      ? await models().Organization.first({ id: options.cursor })
      : undefined;

    // Over-fetch by one to detect a further page; the `id` tiebreaker keeps the
    // cursor stable when the sort column has duplicates.
    const sort = sortBy === 'submittedAt' ? orEarliest : sortable;
    const items =
      after === null
        ? []
        : await matching
            .with(
              (rows) =>
                after &&
                rows.where((row, { fns }) =>
                  isPast(
                    fns.raw,
                    { value: sort(fns.raw, row[sortBy]), id: row.id },
                    { value: after[sortBy], id: after.id },
                    sortType,
                  ),
                ),
            )
            .orderBy([
              (row, { fns }) => sort(fns.raw, row[sortBy])[sortType](),
              (row) => row.id[sortType](),
            ])
            .limit(limit + 1)
            .all();

    const hasMore = items.length > limit;
    const organizations = hasMore ? items.slice(0, limit) : items;
    const nextCursor = hasMore
      ? (organizations[organizations.length - 1]?.id ?? null)
      : null;
    // Only pay for the count on the first (uncursored) request.
    const total = options.cursor
      ? undefined
      : (await matching.aggregate((rows) => ({ count: rows.count() }))).count;

    return { organizations, nextCursor, limit, total };
  }

  async getOrganizationsByUserId(userId: string) {
    return models()
      .Organization.where((organization) =>
        organization.members.some({ userId }),
      )
      .orderBy((organization) => organization.createdAt.desc())
      .all();
  }

  /**
   * The creating user becomes its first ADMIN, so an organization is never
   * ownerless. It starts as a draft: it can't be verified before it publishes a
   * privacy notice, and that notice can only be written once it exists.
   * Creating it accepts the current agreements on its behalf.
   */
  async createOrganization(userId: string, data: OrganizationStoreData) {
    // The validator already required the authority confirmation.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { acceptedVersionIds, authorityConfirmed, ...fields } = data;

    return ormTransaction(async () => {
      const organization = await models().Organization.create({
        ...fields,
        verificationStatus: 'DRAFT',
      });
      await models().OrganizationMember.create({
        organizationId: organization.id,
        userId,
        role: 'ADMIN',
      });

      await this.agreementService.accept(
        organization,
        userId,
        acceptedVersionIds,
      );

      return organization;
    });
  }

  /**
   * Applies an edit, sending the organization back for re-review when it
   * changes the legal identity that was vetted (see
   * {@link requiresReverification}).
   *
   * Events are deliberately left published: a demotion is not a rejection, and
   * the registration guard and public listing already exclude unverified
   * organizations. Leaving the flag alone means they simply reappear once the
   * organization is verified again, instead of every edit silently costing the
   * organization its publication state.
   */
  async updateOrganization(
    organization: Organization,
    data: OrganizationUpdateData,
  ) {
    // Neither a draft nor a pending organization has a verdict to revoke.
    const demote =
      requiresReverification(organization, data) &&
      (organization.verificationStatus === 'VERIFIED' ||
        organization.verificationStatus === 'REJECTED');

    const demoteDate = demote
      ? {
          ...(await this.reviewEntry(organization.id)),
          reviewNote: null,
          reviewedAt: null,
          reviewedByUserId: null,
        }
      : {};

    return this.update(organization.id, { ...data, ...demoteDate });
  }

  async deleteOrganization(id: string) {
    await ormTransaction(async () => {
      // Acceptances outlive the organization as proof of the contract.
      await this.agreementService.markOrganizationDeleted(id);
      found(await models().Organization.where({ id }).deleteFirst());
      await endAdminAccessTo('organization', id);
    });
  }

  async countOwnedResources(id: string) {
    const { events, newsletters } = found(
      await models()
        .Organization.select('id')
        .where({ id })
        .include('events', (rows) => rows.count())
        .include('newsletters', (rows) => rows.count())
        .first(),
    );

    return { events, newsletters };
  }

  /** Puts a previously rejected organization back into the moderation queue. */
  async resubmitForVerification(id: string) {
    const blocker = await this.privacyNoticeService.verificationBlockReason(id);
    if (blocker) {
      throw new ApiError(
        httpStatus.UNPROCESSABLE_ENTITY,
        `Organization cannot be submitted while ${blocker}.`,
      );
    }

    return this.update(id, {
      verificationStatus: 'PENDING',
      submittedAt: new Date(),
      reviewNote: null,
      reviewedAt: null,
      reviewedByUserId: null,
    });
  }

  /**
   * Records a moderation decision.
   *
   * Rejection does not touch the events' `listed` flag. Reach is gated on the
   * organization's live status at every outward-facing action — the public
   * listing, the event `show` route and registration creation — so a rejected
   * organization's events stop reaching anyone the moment the status flips,
   * without overwriting a publication choice that is the owner's to make.
   */
  async applyVerificationDecision(
    id: string,
    reviewerUserId: string,
    status: Extract<OrganizationVerificationStatus, 'VERIFIED' | 'REJECTED'>,
    reviewNote?: string | null,
  ) {
    // Verifying an organization is the moment its events become able to reach
    // the public, so it is also the moment its privacy notice has to hold up.
    // Rejection is never blocked — a notice-less organization must stay
    // rejectable.
    if (status === 'VERIFIED') {
      const blocker =
        await this.privacyNoticeService.verificationBlockReason(id);

      if (blocker) {
        throw new ApiError(
          httpStatus.UNPROCESSABLE_ENTITY,
          `Organization cannot be verified while ${blocker}.`,
        );
      }
    }

    return this.update(id, {
      verificationStatus: status,
      reviewNote: reviewNote ?? null,
      reviewedAt: new Date(),
      reviewedByUserId: reviewerUserId,
    });
  }

  /**
   * Submits a draft once its privacy notice is published, so no organization
   * waits in the queue for a review it can't pass. Null when nothing changed.
   */
  async submitDraft(id: string): Promise<Organization | null> {
    return models()
      .Organization.where({ id, verificationStatus: 'DRAFT' })
      .updateFirst({ verificationStatus: 'PENDING', submittedAt: new Date() });
  }

  // Where an organization re-entering review lands: the queue only takes it
  // with a published notice, otherwise it waits as a draft.
  private async reviewEntry(id: string) {
    const blocker = await this.privacyNoticeService.verificationBlockReason(id);

    return blocker
      ? { verificationStatus: 'DRAFT' as const, submittedAt: null }
      : { verificationStatus: 'PENDING' as const, submittedAt: new Date() };
  }

  async getOverviewCounts() {
    const rows = await models()
      .Organization.groupBy('verificationStatus')
      .aggregate((group) => ({ count: group.count() }));
    const count = (status: OrganizationVerificationStatus) =>
      rows.find((row) => row.verificationStatus === status)?.count ?? 0;

    return {
      total: rows.reduce((sum, row) => sum + row.count, 0),
      draft: count('DRAFT'),
      pending: count('PENDING'),
      verified: count('VERIFIED'),
      rejected: count('REJECTED'),
    };
  }

  private async update(
    id: string,
    data: Partial<Omit<Organization, 'id'>>,
  ): Promise<Organization> {
    return found(await models().Organization.where({ id }).updateFirst(data));
  }
}
