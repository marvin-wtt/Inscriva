import { describe, expect, it } from 'vitest';
import crypto from 'crypto';
import prisma from '../utils/prisma.js';
import { request } from '../utils/request.js';
import { generateAccessToken } from './utils/token.js';
import { uploadFile } from './utils/file.js';
import {
  EventFactory,
  EventManagerFactory,
  FileFactory,
  RegistrationFactory,
  UserFactory,
} from '../../../database/factories/index.js';
import type { Event } from '#generated/prisma/client.js';

// Collects a binary response body instead of reading it as text.
const binary = (
  res: NodeJS.ReadableStream,
  done: (err: Error | null, body: unknown) => void,
) => {
  const chunks: Uint8Array[] = [];
  res.on('data', (chunk: Uint8Array) => chunks.push(chunk));
  res.on('end', () => done(null, Buffer.concat(chunks)));
};
const binaryParser = binary as Parameters<
  ReturnType<typeof request>['parse']
>[0];

const managerToken = async (event: Event, role = 'DIRECTOR') => {
  const user = await UserFactory.create();
  await EventManagerFactory.create({
    event: { connect: { id: event.id } },
    user: { connect: { id: user.id } },
    role,
  });

  return await generateAccessToken(user);
};

const setup = async (role = 'DIRECTOR') => {
  const event = await EventFactory.create();
  const registration = await RegistrationFactory.create({
    event: { connect: { id: event.id } },
    firstName: 'Ada',
    lastName: 'Lovelace',
  });
  const accessToken = await managerToken(event, role);

  return { event, registration, accessToken };
};

const exportUrl = (eventId: string, registrationId: string) =>
  `/api/v1/events/${eventId}/registrations/${registrationId}/export`;

describe('GET /api/v1/events/:eventId/registrations/:registrationId/export', () => {
  it('streams a ZIP with the data, the answers and the README', async () => {
    const { event, registration, accessToken } = await setup();

    const { body, headers } = await request()
      .get(exportUrl(event.id, registration.id))
      .auth(accessToken, { type: 'bearer' })
      .buffer(true)
      .parse(binaryParser)
      .expect(200);

    expect(headers['content-type']).toContain('application/zip');
    expect(headers['content-disposition']).toContain('Lovelace');
    // Stored entries keep their names readable in the archive.
    const archive = (body as Buffer).toString('latin1');
    expect(archive.startsWith('PK')).toBe(true);
    for (const name of ['README.txt', 'registration.json', 'answers.csv']) {
      expect(archive).toContain(name);
    }
    expect(archive).toContain(registration.id);
  });

  it('includes the uploaded files', async () => {
    const { event, registration, accessToken } = await setup();
    const name = crypto.randomUUID() + '.pdf';
    await uploadFile('blank.pdf', name);
    await FileFactory.create({
      registration: { connect: { id: registration.id } },
      name,
      originalName: 'passport.pdf',
    });

    const { body } = await request()
      .get(exportUrl(event.id, registration.id))
      .auth(accessToken, { type: 'bearer' })
      .buffer(true)
      .parse(binaryParser)
      .expect(200);

    expect((body as Buffer).toString('latin1')).toContain('files/passport.pdf');
  });

  it('records the export in the audit log', async () => {
    const { event, registration, accessToken } = await setup();

    await request()
      .get(exportUrl(event.id, registration.id))
      .auth(accessToken, { type: 'bearer' })
      .buffer(true)
      .parse(binaryParser)
      .expect(200);

    const entry = await prisma.auditLog.findFirst({
      where: { entityId: registration.id, action: 'exported' },
    });
    expect(entry).not.toBeNull();
    expect(entry?.eventId).toBe(event.id);
  });

  it.each([
    { role: 'DIRECTOR', status: 200 },
    { role: 'COORDINATOR', status: 200 },
    { role: 'TREASURER', status: 403 },
    { role: 'COUNSELOR', status: 403 },
    { role: 'VIEWER', status: 403 },
  ])('responds with `$status` for a $role', async ({ role, status }) => {
    const { event, registration, accessToken } = await setup(role);

    await request()
      .get(exportUrl(event.id, registration.id))
      .auth(accessToken, { type: 'bearer' })
      .buffer(true)
      .parse(binaryParser)
      .expect(status);
  });

  it('responds with `403` for an organization admin', async () => {
    const { event, registration } = await setup();
    const user = await UserFactory.create();
    await prisma.organizationMember.create({
      data: {
        organizationId: event.organizationId,
        userId: user.id,
        role: 'ADMIN',
      },
    });

    await request()
      .get(exportUrl(event.id, registration.id))
      .auth(await generateAccessToken(user), { type: 'bearer' })
      .expect(403);
  });

  it('responds with `404` for a registration of another event', async () => {
    const { event, accessToken } = await setup();
    const other = await RegistrationFactory.create({
      event: { connect: { id: (await EventFactory.create()).id } },
    });

    await request()
      .get(exportUrl(event.id, other.id))
      .auth(accessToken, { type: 'bearer' })
      .expect(404);
  });

  it('responds with `401` when unauthenticated', async () => {
    const { event, registration } = await setup();

    await request().get(exportUrl(event.id, registration.id)).expect(401);
  });
});
