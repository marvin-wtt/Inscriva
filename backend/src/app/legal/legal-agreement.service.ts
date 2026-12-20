import { inject, injectable } from 'inversify';
import httpStatus from 'http-status';
import { BaseService } from '#core/base/BaseService';
import ApiError from '#core/router/ApiError';
import {
  LEGAL_AGREEMENT_TYPES,
  type LegalAgreementAcceptedVersions,
  type LegalAgreementType,
} from '@inscriva/common/entities';
import { LegalService } from './legal.service.js';

/** How long an acceptance is kept as proof once its organization is deleted. */
const RETENTION_YEARS = 3;

@injectable()
export class LegalAgreementService extends BaseService {
  constructor(
    @inject(LegalService) private readonly legalService: LegalService,
  ) {
    super();
  }

  /** The current versions the organization has not accepted yet. */
  async getPending(organizationId: string) {
    const current = await this.legalService.getCurrentVersions(
      LEGAL_AGREEMENT_TYPES,
    );
    const accepted = await this.db.legalAgreementAcceptance.findMany({
      where: {
        organizationId,
        versionId: { in: current.map(({ id }) => id) },
      },
      select: { versionId: true },
    });
    const acceptedIds = new Set(accepted.map(({ versionId }) => versionId));

    return current.filter(({ id }) => !acceptedIds.has(id));
  }

  /**
   * Records the acceptance of every pending agreement. The ids must name
   * exactly what is pending now: anything else means the user saw an outdated
   * text, so they get a conflict and reload it.
   */
  async accept(
    organization: { id: string; name: string },
    userId: string,
    acceptedVersionIds: LegalAgreementAcceptedVersions,
  ) {
    await this.transaction(async () => {
      const pending = await this.getPending(organization.id);
      const given = Object.entries(acceptedVersionIds);
      const matches =
        given.length === pending.length &&
        pending.every(
          ({ id, type }) =>
            acceptedVersionIds[type as LegalAgreementType] === id,
        );
      if (!matches) {
        throw new ApiError(
          httpStatus.CONFLICT,
          'The agreements have changed. Review the current versions.',
        );
      }

      const user = await this.db.user.findUniqueOrThrow({
        where: { id: userId },
        select: { name: true },
      });

      await this.db.legalAgreementAcceptance.createMany({
        data: pending.map(({ id }) => ({
          versionId: id,
          organizationId: organization.id,
          organizationName: organization.name,
          userId,
          userName: user.name,
        })),
      });
    });
  }

  /** Starts the retention period; call before deleting the organization. */
  async markOrganizationDeleted(organizationId: string) {
    await this.db.legalAgreementAcceptance.updateMany({
      where: { organizationId },
      data: { organizationDeletedAt: new Date() },
    });
  }

  async purgeExpired(now = new Date()) {
    const cutoff = new Date(now);
    cutoff.setFullYear(cutoff.getFullYear() - RETENTION_YEARS);

    const { count } = await this.prisma.legalAgreementAcceptance.deleteMany({
      where: { organizationDeletedAt: { lt: cutoff } },
    });

    return count;
  }
}
