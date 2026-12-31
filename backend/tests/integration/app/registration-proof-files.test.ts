import { describe, expect, it } from 'vitest';
import crypto from 'crypto';
import {
  EventFactory,
  EventManagerFactory,
  FileFactory,
  OrganizationFactory,
  UserFactory,
} from '../../../database/factories/index.js';
import { createForm } from './utils/form.js';
import { generateAccessToken } from './utils/token.js';
import { uploadFile } from './utils/file.js';
import { request } from '../utils/request.js';
import prisma from '../utils/prisma.js';
import { eventListed } from './fixtures/registration.fixtures.js';

const terms = {
  type: 'boolean',
  name: 'terms',
  title: 'I accept the [terms]({_file.toc}).',
  keepAsProof: true,
  isRequired: true,
};
const rules = {
  type: 'boolean',
  name: 'rules',
  title: 'See the [rules]({_file.rules}).',
};

const setup = async () => {
  const organization = await OrganizationFactory.create({
    verificationStatus: 'VERIFIED',
  });
  const event = await EventFactory.create({
    ...eventListed,
    form: createForm([
      { type: 'text', name: 'first_name', isRequired: true },
      terms,
      rules,
    ]),
    organization: { connect: { id: organization.id } },
  });
  const user = await UserFactory.create();
  await EventManagerFactory.create({
    event: { connect: { id: event.id } },
    user: { connect: { id: user.id } },
    role: 'DIRECTOR',
  });

  return { event, accessToken: await generateAccessToken(user) };
};

const eventFile = async (eventId: string, field: string) => {
  const name = crypto.randomUUID() + '.pdf';
  await uploadFile('blank.pdf', name);

  return FileFactory.create({
    event: { connect: { id: eventId } },
    field,
    accessLevel: 'public',
    originalName: `${field}.pdf`,
    name,
  });
};

const formVersionOf = async (eventId: string) =>
  (await request().get(`/api/v1/events/${eventId}`).expect(200)).body.data
    .formVersion as string;

const register = (eventId: string, body: object) =>
  request().post(`/api/v1/events/${eventId}/registrations`).send(body);

describe('files linked from proof texts', () => {
  it('keeps the linked file with the registration, and only that one', async () => {
    const { event } = await setup();
    const toc = await eventFile(event.id, 'toc');
    await eventFile(event.id, 'rules');

    const { body } = await register(event.id, {
      data: { first_name: 'Jane', terms: true },
    }).expect(201);

    const kept = await prisma.file.findMany({
      where: { registrationId: body.data.id },
    });
    // `rules` is linked by the form, but not from a text kept as proof.
    expect(kept).toEqual([
      expect.objectContaining({ field: 'proof:toc', name: toc.name }),
    ]);
  });

  it('serves the kept file after the event file was replaced', async () => {
    const { event, accessToken } = await setup();
    const toc = await eventFile(event.id, 'toc');
    const { body } = await register(event.id, {
      data: { first_name: 'Jane', terms: true },
    }).expect(201);

    await request()
      .delete(`/api/v1/files/${toc.id}`)
      .auth(accessToken, { type: 'bearer' })
      .expect(204);
    await eventFile(event.id, 'toc');

    const { body: registration } = await request()
      .get(`/api/v1/events/${event.id}/registrations/${body.data.id}`)
      .auth(accessToken, { type: 'bearer' })
      .expect(200);
    const keptId = registration.data.proofFiles.toc.id as string;

    await request()
      .get(`/api/v1/files/${keptId}`)
      .auth(accessToken, { type: 'bearer' })
      .expect(200);
    // Neither an upload nor a custom file.
    expect(registration.data.customFiles).toEqual({});
  });

  it('refuses a form opened before a linked file was replaced', async () => {
    const { event } = await setup();
    await eventFile(event.id, 'toc');
    const formVersion = await formVersionOf(event.id);

    await eventFile(event.id, 'toc');

    const { body } = await register(event.id, {
      data: { first_name: 'Jane', terms: true },
      displayed: { formVersion, total: 0 },
    }).expect(409);
    expect(body).toHaveProperty('errorCode', 'REGISTRATION_FORM_CHANGED');
  });
});
