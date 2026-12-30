import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mock, mockReset } from 'vitest-mock-extended';
import { modelMock } from '../utils/orm-mock.js';
import type { InternalField } from '#generated/prisma/client.js';
import type { AuditService } from '#app/audit/audit.service';
import type { RegistrationService } from '#app/registration/registration.service';
import type { TableTemplateService } from '#app/tableTemplate/table-template.service';

const fields = modelMock();

vi.mock('#core/database/orm.client', () => ({
  models: () => ({ InternalField: fields }),
  ormTransaction: (fn: () => Promise<unknown>) => fn(),
}));

const { InternalFieldService } =
  await import('#app/internalField/internal-field.service');

const audit = mock<AuditService>();
const registrations = mock<RegistrationService>();
const tables = mock<TableTemplateService>();
const service = new InternalFieldService(audit, registrations, tables);

const event = {
  id: 'event-1',
  sensitiveDataPurgedAt: null,
  sensitiveDataClearedAt: null,
  registrationDataPurgedAt: null,
};
const field: InternalField = {
  id: 'field-1',
  eventId: event.id,
  key: 'bus',
  label: { en: 'Bus' },
  type: 'TEXT',
  options: null,
  privacyCategory: null,
  archivedAt: null,
  createdAt: new Date(),
  updatedAt: null,
};
const choice: InternalField = {
  ...field,
  type: 'CHOICE',
  options: [
    { value: 'n', label: { en: 'North' } },
    { value: 's', label: { en: 'South' } },
  ],
};

const stored = (current: InternalField, values: unknown[] = []) => {
  fields.first.mockResolvedValue(current);
  registrations.holdsInternalValues.mockResolvedValue(values.length > 0);
  registrations.internalValues.mockResolvedValue(values);
};
const written = () =>
  fields.updateFirst.mock.calls[0]?.[0] as Partial<InternalField>;

beforeEach(() => {
  vi.clearAllMocks();
  mockReset(audit);
  mockReset(registrations);
  mockReset(tables);
  fields.updateFirst.mockImplementation((data: Partial<InternalField>) =>
    Promise.resolve({ ...field, ...data }),
  );
  fields.deleteFirst.mockResolvedValue(field);
});

describe('InternalFieldService', () => {
  it('refuses another type while registrations hold values', async () => {
    stored(field, ['A']);

    await expect(
      service.updateField(event, field, { type: 'DATE' }),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(fields.updateFirst).not.toHaveBeenCalled();
  });

  it('moves the columns with a field that becomes a file', async () => {
    stored(field);

    await service.updateField(event, field, { type: 'FILE' });

    expect(tables.moveColumns).toHaveBeenCalledWith(
      event.id,
      'customData.bus',
      'customFiles.bus',
    );
  });

  it('renames a used option but never removes it', async () => {
    stored(choice, ['n']);
    const south = { value: 's', label: { en: 'South' } };

    await expect(
      service.updateField(event, choice, { options: [south] }),
    ).rejects.toMatchObject({ statusCode: 409 });

    await service.updateField(event, choice, {
      options: [
        { value: 'n', label: { en: 'Up' } },
        south,
        { label: { en: 'S' } },
      ],
    });
    expect(written().options).toEqual([
      { value: 'n', label: { en: 'Up' } },
      south,
      { value: 's_2', label: { en: 'S' } },
    ]);
  });

  it('removes an option only when no value names it, in a list neither', async () => {
    const [north] = choice.options ?? [];

    stored(choice, [['n', 's']]);
    await expect(
      service.updateField(event, choice, { options: [north] }),
    ).rejects.toMatchObject({ statusCode: 409 });

    stored(choice, ['n', ['n']]);
    await service.updateField(event, choice, { options: [north] });
    expect(written().options).toEqual([north]);
  });

  it('keeps filled values from becoming sensitive after the purge', async () => {
    stored(field, ['A']);

    await expect(
      service.updateField(
        { ...event, sensitiveDataPurgedAt: new Date() },
        field,
        { privacyCategory: 'health' },
      ),
    ).rejects.toMatchObject({ statusCode: 409 });

    await service.updateField(event, field, { privacyCategory: 'health' });
    expect(written().privacyCategory).toBe('health');
  });

  it('keeps the archiving date when archived again', async () => {
    const archivedAt = new Date('2026-01-01');
    stored({ ...field, archivedAt });

    await service.updateField(event, field, { archived: true });

    expect(written().archivedAt).toBe(archivedAt);
  });

  it('deletes a field in use only once archived', async () => {
    stored(field, ['A', 'B']);
    await expect(service.deleteField(field)).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(registrations.clearInternalField).not.toHaveBeenCalled();

    stored({ ...field, archivedAt: new Date() }, ['A', 'B']);
    registrations.clearInternalField.mockResolvedValue(2);
    await service.deleteField(field);

    expect(tables.removeColumns).toHaveBeenCalledWith(
      event.id,
      'customData.bus',
    );
    expect(fields.deleteFirst).toHaveBeenCalled();
    expect(audit.deleted.mock.calls[0]?.[2]).toEqual({
      details: { values: { count: 2 } },
    });
  });
});
