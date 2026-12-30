import httpStatus from 'http-status';
import { inject, injectable } from 'inversify';
import type { Event, InternalField } from '#generated/prisma/client';
import { found } from '#core/database/found';
import { models, ormTransaction } from '#core/database/orm.client';
import ApiError from '#core/router/ApiError';
import { AuditService } from '#app/audit/audit.service';
import { RegistrationService } from '#app/registration/registration.service';
import { TableTemplateService } from '#app/tableTemplate/table-template.service';
import { internalFieldAuditPolicy } from '#app/internalField/internal-field.audit';
import { uniqueKey } from '#app/internalField/internal-field.keys';
import { internalFieldPath, isSpecialCategory } from '@inscriva/common/form';
import { isRetentionPurged } from '@inscriva/common/privacy';
import type {
  InternalFieldCreateData,
  InternalFieldOption,
  InternalFieldOptionData,
  InternalFieldUpdateData,
} from '@inscriva/common/entities';

type PurgeState = Pick<
  Event,
  | 'sensitiveDataPurgedAt'
  | 'sensitiveDataClearedAt'
  | 'registrationDataPurgedAt'
>;

/** A field a new event starts with, copied or from a preset. */
export type InternalFieldSeed = Pick<InternalField, 'key' | 'label' | 'type'> &
  Partial<Pick<InternalField, 'options' | 'privacyCategory' | 'archivedAt'>>;

const conflict = (code: string, message: string) =>
  new ApiError(httpStatus.CONFLICT, message, { code });

/**
 * Owns the definitions, their keys and the rules for changing them. Values
 * belong to the registrations and columns to the table templates; both do
 * their part when a field goes.
 */
@injectable()
export class InternalFieldService {
  constructor(
    @inject(AuditService) private readonly audit: AuditService,
    @inject(RegistrationService)
    private readonly registrationService: RegistrationService,
    @inject(TableTemplateService)
    private readonly tableTemplateService: TableTemplateService,
  ) {}

  async getFieldById(eventId: string, id: string) {
    return models().InternalField.where({ id, eventId }).first();
  }

  async createField(eventId: string, data: InternalFieldCreateData) {
    return ormTransaction(async () => {
      const existing = await models()
        .InternalField.select('key')
        .where({ eventId })
        .all();

      const field = await models().InternalField.create({
        eventId,
        key: uniqueKey(
          data.label,
          existing.map(({ key }) => key),
          'field',
        ),
        label: data.label,
        type: data.type,
        options: storedOptions(data.type, data.options ?? null),
        privacyCategory: data.privacyCategory ?? null,
      });
      await this.audit.created(internalFieldAuditPolicy, field);

      return field;
    });
  }

  async updateField(
    event: PurgeState & Pick<Event, 'id'>,
    { id }: Pick<InternalField, 'id'>,
    data: InternalFieldUpdateData,
  ) {
    return ormTransaction(async () => {
      const field = await this.lockField(id);
      const type = data.type ?? field.type;
      const options = data.options === undefined ? field.options : data.options;
      if (type === 'CHOICE' && !options?.length) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'A choice needs options.');
      }

      if (type !== field.type) {
        await this.assertUnused(field, 'its type cannot be changed');
      } else if (type === 'CHOICE') {
        await this.assertRemovedOptionsUnused(field, options ?? []);
      }
      if (
        !isSpecialCategory(field.privacyCategory) &&
        isSpecialCategory(data.privacyCategory) &&
        isRetentionPurged(event)
      ) {
        // Shown as deleted from then on, its values would be there unseen.
        await this.assertUnused(
          field,
          'it cannot be marked as sensitive after the sensitive data was deleted',
        );
      }

      const after = found(
        await models()
          .InternalField.where({ id })
          .updateFirst({
            label: data.label,
            type,
            options: storedOptions(type, options),
            privacyCategory: data.privacyCategory,
            archivedAt:
              data.archived === undefined
                ? undefined
                : data.archived
                  ? (field.archivedAt ?? new Date())
                  : null,
          }),
      );
      if (internalFieldPath(after) !== internalFieldPath(field)) {
        await this.tableTemplateService.moveColumns(
          field.eventId,
          internalFieldPath(field),
          internalFieldPath(after),
        );
      }
      await this.audit.updated(internalFieldAuditPolicy, field, after);

      return after;
    });
  }

  /**
   * Deletes the field with its values, files and columns. One holding values
   * has to be archived first, so nobody loses them with a single click.
   */
  async deleteField({ id }: Pick<InternalField, 'id'>): Promise<void> {
    await ormTransaction(async () => {
      const field = await this.lockField(id);
      if (!field.archivedAt) {
        await this.assertUnused(field, 'archive it before deleting it');
      }

      const count = await this.registrationService.clearInternalField(field);
      await this.tableTemplateService.removeColumns(
        field.eventId,
        internalFieldPath(field),
      );
      found(await models().InternalField.where({ id }).deleteFirst());

      await this.audit.deleted(internalFieldAuditPolicy, field, {
        details: { values: { count } },
      });
    });
  }

  /** The field as it is now; writes of its values wait until this is done. */
  private async lockField(id: string) {
    const field = await models()
      .InternalField.where({ id })
      .forUpdate()
      .first();
    if (!field) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Internal field not found.');
    }

    return field;
  }

  private async assertUnused(field: InternalField, consequence: string) {
    if (await this.registrationService.holdsInternalValues(field)) {
      throw conflict(
        'INTERNAL_FIELD_IN_USE',
        `Registrations hold values of this field: ${consequence}.`,
      );
    }
  }

  /** A used option can be renamed, never removed. */
  private async assertRemovedOptionsUnused(
    field: InternalField,
    next: InternalFieldOptionData[],
  ) {
    const kept = new Set(next.map(({ value }) => value));
    const removed = (field.options ?? []).filter(
      ({ value }) => !kept.has(value),
    );
    if (removed.length === 0) {
      return;
    }

    // One option, or a list of them.
    const used = new Set(
      (await this.registrationService.internalValues(field)).flat(),
    );
    const inUse = removed.find(({ value }) => used.has(value));
    if (inUse) {
      throw conflict(
        'INTERNAL_FIELD_OPTION_IN_USE',
        `Registrations hold the option "${inUse.value}", so it cannot be removed.`,
      );
    }
  }
}

/** The options as stored: new ones named, none for any other type. */
function storedOptions(
  type: InternalField['type'],
  options: InternalFieldOptionData[] | null,
) {
  if (type !== 'CHOICE' || !options) {
    return null;
  }

  const taken = options.flatMap(({ value }) => value ?? []);

  return options.map(({ value, label }): InternalFieldOption => {
    if (value !== undefined) {
      return { value, label };
    }
    const added = uniqueKey(label, taken, 'option');
    taken.push(added);

    return { value: added, label };
  });
}
