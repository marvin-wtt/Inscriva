import { describe, expect, it } from 'vitest';
import {
  EventFactory,
  EventManagerFactory,
  FileFactory,
  InternalFieldFactory,
  RegistrationFactory,
  TableTemplateFactory,
  UserFactory,
} from '../../../prisma/factories/index.js';
import prisma from '../utils/prisma.js';
import { request } from '../utils/request.js';
import { generateAccessToken } from './utils/token.js';
import { up } from '../../../prisma/migrations/20261224120000_internal_fields/migration.js';

async function eventWith(role = 'DIRECTOR') {
  const event = await EventFactory.create();
  const user = await UserFactory.create();
  await EventManagerFactory.create({
    event: { connect: { id: event.id } },
    user: { connect: { id: user.id } },
    role,
  });
  const token = await generateAccessToken(user);
  const connect = { event: { connect: { id: event.id } } };

  return {
    event,
    token,
    connect,
    url: `/api/v1/events/${event.id}/internal-fields`,
  };
}

const columns = (...fields: string[]) => ({
  title: { en: 'List' },
  order: 1,
  sortBy: fields[0],
  columns: fields.map((field) => ({
    name: field,
    label: { en: field },
    field,
    source: 'custom',
  })),
});

describe('/api/v1/events/:eventId/internal-fields', () => {
  describe('GET', () => {
    it('should list archived fields too, oldest first', async () => {
      const { token, connect, url } = await eventWith('VIEWER');
      await InternalFieldFactory.create({
        ...connect,
        key: 'second',
        createdAt: new Date('2026-02-01'),
      });
      await InternalFieldFactory.create({
        ...connect,
        key: 'first',
        createdAt: new Date('2026-01-01'),
        archivedAt: new Date(),
      });

      const { body } = await request()
        .get(url)
        .auth(token, { type: 'bearer' })
        .expect(200);

      expect(body.data.map((field: { key: string }) => field.key)).toEqual([
        'first',
        'second',
      ]);
    });

    it('should respond with `403` to someone outside the team', async () => {
      const { url } = await eventWith();
      const token = await generateAccessToken(await UserFactory.create());

      await request().get(url).auth(token, { type: 'bearer' }).expect(403);
    });
  });

  describe('POST', () => {
    it('should name the field and its options', async () => {
      const { token, url } = await eventWith();
      const create = () =>
        request()
          .post(url)
          .send({
            label: { en: 'Bus' },
            type: 'CHOICE',
            options: [{ label: { en: 'North' } }, { label: { en: 'North' } }],
          })
          .auth(token, { type: 'bearer' })
          .expect(201);

      const first = await create();
      const second = await create();

      expect(first.body.data).toMatchObject({
        key: 'bus',
        archivedAt: null,
        privacyCategory: null,
        options: [{ value: 'north' }, { value: 'north_2' }],
      });
      expect(second.body.data.key).toBe('bus_2');
    });

    it.each([
      ['no label', { type: 'TEXT' }],
      ['an unknown type', { label: { en: 'A' }, type: 'COLOR' }],
      ['a choice without options', { label: { en: 'A' }, type: 'CHOICE' }],
      [
        'an ordinary data category',
        { label: { en: 'A' }, type: 'TEXT', privacyCategory: 'name' },
      ],
    ])('should respond with `400` for %s', async (_name, data) => {
      const { token, url } = await eventWith();

      await request()
        .post(url)
        .send(data)
        .auth(token, { type: 'bearer' })
        .expect(400);
    });

    it('should respond with `403` when the role may not edit the event', async () => {
      const { token, url } = await eventWith('VIEWER');

      await request()
        .post(url)
        .send({ label: { en: 'A' }, type: 'TEXT' })
        .auth(token, { type: 'bearer' })
        .expect(403);
    });
  });

  describe('PATCH', () => {
    it('should keep the key when renamed', async () => {
      const { token, connect, url } = await eventWith();
      const field = await InternalFieldFactory.create({
        ...connect,
        key: 'bus',
      });

      const { body } = await request()
        .patch(`${url}/${field.id}`)
        .send({ label: { en: 'Coach' } })
        .auth(token, { type: 'bearer' })
        .expect(200);

      expect(body.data).toMatchObject({ key: 'bus', label: { en: 'Coach' } });
    });

    it('should refuse another type or fewer options once in use', async () => {
      const { token, connect, url } = await eventWith();
      const field = await InternalFieldFactory.create({
        ...connect,
        key: 'bus',
        type: 'CHOICE',
        options: [
          { value: 'n', label: { en: 'North' } },
          { value: 's', label: { en: 'South' } },
        ],
      });
      await RegistrationFactory.create({
        ...connect,
        customData: { bus: 'n' },
      });
      const patch = (data: object) =>
        request()
          .patch(`${url}/${field.id}`)
          .send(data)
          .auth(token, { type: 'bearer' });

      await patch({ type: 'TEXT' }).expect(409);
      await patch({
        options: [{ value: 's', label: { en: 'South' } }],
      }).expect(409);
      await patch({
        options: [{ value: 'n', label: { en: 'Up north' } }],
      }).expect(200);
    });

    it('should point the columns at the files of a field that takes them now', async () => {
      const { token, connect, url } = await eventWith();
      const field = await InternalFieldFactory.create({
        ...connect,
        key: 'scan',
      });
      const template = await TableTemplateFactory.create({
        ...connect,
        data: columns('customData.scan'),
      });

      await request()
        .patch(`${url}/${field.id}`)
        .send({ type: 'FILE' })
        .auth(token, { type: 'bearer' })
        .expect(200);

      const { data } = await prisma.tableTemplate.findUniqueOrThrow({
        where: { id: template.id },
      });
      expect(data).toMatchObject({ columns: [{ field: 'customFiles.scan' }] });
    });

    it('should refuse to mark filled values as sensitive after the purge', async () => {
      const { event, token, connect, url } = await eventWith();
      const field = await InternalFieldFactory.create({
        ...connect,
        key: 'meds',
      });
      await RegistrationFactory.create({
        ...connect,
        customData: { meds: 'x' },
      });
      await prisma.event.update({
        where: { id: event.id },
        data: { sensitiveDataPurgedAt: new Date() },
      });

      await request()
        .patch(`${url}/${field.id}`)
        .send({ privacyCategory: 'health' })
        .auth(token, { type: 'bearer' })
        .expect(409);
    });
  });

  describe('DELETE', () => {
    it('should want a field in use archived first, then delete it everywhere', async () => {
      const { token, connect, url } = await eventWith();
      // A name taken over from before, as a path needs quoting.
      const key = 'Bus "A"';
      const field = await InternalFieldFactory.create({ ...connect, key });
      const registration = await RegistrationFactory.create({
        ...connect,
        customData: { [key]: 'x', other: 'y' },
      });
      const template = await TableTemplateFactory.create({
        ...connect,
        data: columns(`customData.${key}`, 'data.name'),
      });
      const destroy = () =>
        request().delete(`${url}/${field.id}`).auth(token, { type: 'bearer' });

      await destroy().expect(409);
      await request()
        .patch(`${url}/${field.id}`)
        .send({ archived: true })
        .auth(token, { type: 'bearer' })
        .expect(200);
      await destroy().expect(204);

      const stored = await prisma.registration.findUniqueOrThrow({
        where: { id: registration.id },
      });
      expect(stored.customData).toEqual({ other: 'y' });
      const { data } = await prisma.tableTemplate.findUniqueOrThrow({
        where: { id: template.id },
      });
      expect(data).toMatchObject({
        columns: [{ field: 'data.name' }],
        sortBy: null,
      });
    });

    it('should detach the files of a deleted file field', async () => {
      const { token, connect, url } = await eventWith();
      const field = await InternalFieldFactory.create({
        ...connect,
        key: 'scan',
        type: 'FILE',
        archivedAt: new Date(),
      });
      const registration = await RegistrationFactory.create(connect);
      const file = await FileFactory.create({
        registration: { connect: { id: registration.id } },
        field: 'custom:scan',
      });

      await request()
        .delete(`${url}/${field.id}`)
        .auth(token, { type: 'bearer' })
        .expect(204);

      const stored = await prisma.file.findUniqueOrThrow({
        where: { id: file.id },
      });
      expect(stored.registrationId).toBeNull();
    });
  });
});

describe('data migration: internal_fields', () => {
  it('should define what columns and registrations use', async () => {
    const { event, connect } = await eventWith();
    await TableTemplateFactory.create({
      ...connect,
      data: columns('customData.Bus no', 'customFiles.scan', 'data.name'),
    });
    const registration = await RegistrationFactory.create({
      ...connect,
      customData: { 'Bus no': '4', bus: 'x', empty: '' },
    });

    await prisma.$transaction((tx) => up(tx));

    const fields = await prisma.internalField.findMany({
      where: { eventId: event.id },
      orderBy: { id: 'asc' },
    });
    expect(fields.map(({ key, type }) => [key, type])).toEqual([
      ['Bus no', 'TEXT'],
      ['scan', 'FILE'],
      ['bus', 'TEXT'],
    ]);
    const stored = await prisma.registration.findUniqueOrThrow({
      where: { id: registration.id },
    });
    expect(stored.customData).toEqual({ 'Bus no': '4', bus: 'x' });
    const setting = await prisma.eventSetting.findFirstOrThrow({
      where: { eventId: event.id, key: 'internal-fields' },
    });
    expect(setting.data).toEqual({ sensitivityReviewPending: true });
  });

  it('should convert older conditions, also without any field', async () => {
    const { connect } = await eventWith();
    const template = await TableTemplateFactory.create({
      ...connect,
      data: { ...columns('data.name'), filter: '$data.name notempty' },
    });

    await prisma.$transaction((tx) => up(tx));

    const { data } = await prisma.tableTemplate.findUniqueOrThrow({
      where: { id: template.id },
    });
    expect(data).toMatchObject({ filter: '{data.name} notempty' });
  });

  it('should rename what no key can be', async () => {
    const { event, connect } = await eventWith();
    const template = await TableTemplateFactory.create({
      ...connect,
      data: columns(
        'customData.bus.seat',
        'customFiles.Scan',
        'customFiles.scan',
      ),
    });
    const registration = await RegistrationFactory.create({
      ...connect,
      customData: { bus: { seat: '4' } },
    });
    const file = await FileFactory.create({
      registration: { connect: { id: registration.id } },
      field: 'custom:scan',
    });

    await prisma.$transaction((tx) => up(tx));

    const fields = await prisma.internalField.findMany({
      where: { eventId: event.id },
      orderBy: { id: 'asc' },
    });
    expect(fields.map(({ key }) => key)).toEqual([
      'bus_seat',
      'Scan',
      'scan_2',
    ]);
    const stored = await prisma.registration.findUniqueOrThrow({
      where: { id: registration.id },
    });
    expect(stored.customData).toEqual({ bus_seat: '4' });
    const { field } = await prisma.file.findUniqueOrThrow({
      where: { id: file.id },
    });
    expect(field).toBe('custom:scan_2');
    const { data } = await prisma.tableTemplate.findUniqueOrThrow({
      where: { id: template.id },
    });
    // Names and labels stay: only what a column reads has moved.
    expect(data).toMatchObject({
      columns: [
        { field: 'customData.bus_seat' },
        { field: 'customFiles.Scan' },
        { field: 'customFiles.scan_2' },
      ],
    });
  });
});
