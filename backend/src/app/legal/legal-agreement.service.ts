import { inject, injectable } from 'inversify';
import httpStatus from 'http-status';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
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
export class LegalAgreementService {
  constructor(
    @inject(LegalService) private readonly legalService: LegalService,
  ) {}

  /** The current versions the organization has not accepted yet. */
  async getPending(organizationId: string) {
    const current = await this.legalService.getCurrentVersions(
      LEGAL_AGREEMENT_TYPES,
    );
    const accepted = await models()
      .LegalAgreementAcceptance.select('versionId')
      .where({ organizationId })
      .where((acceptance) =>
        acceptance.versionId.in(current.map(({ id }) => id)),
      )
      .all();
    const acceptedIds = new Set<string>(
      accepted.map(({ versionId }) => versionId),
    );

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
    await ormTransaction(async () => {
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

      if (pending.length === 0) {
        return;
      }

      const user = found(
        await models().User.select('name').where({ id: userId }).first(),
      );

      await models().LegalAgreementAcceptance.createAndCount(
        pending.map(({ id }) => ({
          versionId: id,
          organizationId: organization.id,
          organizationName: organization.name,
          userId,
          userName: user.name,
        })),
      );
    });
  }

  /** Starts the retention period; call before deleting the organization. */
  async markOrganizationDeleted(organizationId: string) {
    await models()
      .LegalAgreementAcceptance.where({ organizationId })
      .updateAndCount({ organizationDeletedAt: new Date() });
  }

  async purgeExpired(now = new Date()) {
    const cutoff = new Date(now);
    cutoff.setFullYear(cutoff.getFullYear() - RETENTION_YEARS);

    return models()
      .LegalAgreementAcceptance.where((acceptance) =>
        acceptance.organizationDeletedAt.lt(cutoff),
      )
      .deleteAndCount();
  }
}
