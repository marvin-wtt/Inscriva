import { describe, expect, it } from 'vitest';
import {
  EventFactory,
  EventManagerFactory,
  EventNoteFactory,
  UserFactory,
} from '../../../database/factories/index.js';
import { request } from '../utils/request.js';
import prisma from '../utils/prisma.js';
import { generateAccessToken } from './utils/token.js';
import type { Event } from '#generated/prisma/client.js';

describe('/api/v1/events/:eventId/notes', () => {
  const createEventWithManager = async (role = 'DIRECTOR') => {
    const event = await EventFactory.create({ countries: ['de', 'fr'] });
    const user = await UserFactory.create();
    await EventManagerFactory.create({
      event: { connect: { id: event.id } },
      user: { connect: { id: user.id } },
      role,
    });

    return { event, user, accessToken: await generateAccessToken(user) };
  };

  const createNote = (
    event: Event,
    data?: Partial<Parameters<typeof EventNoteFactory.create>[0]>,
  ) =>
    EventNoteFactory.create({ event: { connect: { id: event.id } }, ...data });

  describe('GET /', () => {
    it.each(['DIRECTOR', 'COORDINATOR', 'COUNSELOR', 'VIEWER'])(
      'lets a %s read the board',
      async (role) => {
        const { event, accessToken } = await createEventWithManager(role);
        await createNote(event);

        const response = await request()
          .get(`/api/v1/events/${event.id}/notes`)
          .auth(accessToken, { type: 'bearer' })
          .expect(200);

        expect(response.body.data).toHaveLength(1);
      },
    );

    // The treasurer's role is finances only.
    it('refuses a treasurer', async () => {
      const { event, accessToken } = await createEventWithManager('TREASURER');

      await request()
        .get(`/api/v1/events/${event.id}/notes`)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('refuses someone who does not manage the event', async () => {
      const { event } = await createEventWithManager();
      const outsider = await UserFactory.create();

      await request()
        .get(`/api/v1/events/${event.id}/notes`)
        .auth(await generateAccessToken(outsider), { type: 'bearer' })
        .expect(403);
    });

    it('lists pinned notes first', async () => {
      const { event, accessToken } = await createEventWithManager();
      await createNote(event, { title: { default: 'Wi-Fi' } });
      await createNote(event, {
        title: { default: 'Emergency' },
        pinned: true,
      });

      const response = await request()
        .get(`/api/v1/events/${event.id}/notes`)
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(
        response.body.data.map(
          (note: { title: { default: string } }) => note.title.default,
        ),
      ).toEqual(['Emergency', 'Wi-Fi']);
    });

    it('does not show notes of another event', async () => {
      const { event, accessToken } = await createEventWithManager();
      const other = await EventFactory.create();
      const note = await createNote(other);

      await request()
        .get(`/api/v1/events/${event.id}/notes/${note.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(404);
    });
  });

  describe('POST /', () => {
    it.each([
      { role: 'DIRECTOR', status: 201 },
      { role: 'COORDINATOR', status: 201 },
      { role: 'COUNSELOR', status: 201 },
      { role: 'TREASURER', status: 403 },
      { role: 'VIEWER', status: 403 },
    ])('responds $status to a $role', async ({ role, status }) => {
      const { event, accessToken } = await createEventWithManager(role);

      await request()
        .post(`/api/v1/events/${event.id}/notes`)
        .send({ title: { default: 'Emergency' }, icon: 'local_hospital' })
        .auth(accessToken, { type: 'bearer' })
        .expect(status);
    });

    it('records who wrote the note', async () => {
      const { event, user, accessToken } = await createEventWithManager();

      const response = await request()
        .post(`/api/v1/events/${event.id}/notes`)
        .send({
          title: { de: 'Krankenhaus', fr: 'Hôpital' },
          icon: 'home',
          group: 'fr',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expect(response.body.data).toMatchObject({
        title: { de: 'Krankenhaus', fr: 'Hôpital' },
        body: null,
        group: 'fr',
        pinned: false,
        updatedBy: { id: user.id, name: user.name },
      });
    });

    it('refuses a group the event does not run', async () => {
      const { event, accessToken } = await createEventWithManager();

      await request()
        .post(`/api/v1/events/${event.id}/notes`)
        .send({ title: { default: 'Hospital' }, icon: 'home', group: 'pl' })
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });
  });

  describe('PATCH /:noteId', () => {
    it('makes the editor the last author', async () => {
      const { event, accessToken, user } =
        await createEventWithManager('COORDINATOR');
      const note = await createNote(event);

      const response = await request()
        .patch(`/api/v1/events/${event.id}/notes/${note.id}`)
        .send({ pinned: true })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(response.body.data).toMatchObject({
        title: note.title,
        pinned: true,
        updatedBy: { id: user.id },
      });
    });

    it('refuses a viewer', async () => {
      const { event, accessToken } = await createEventWithManager('VIEWER');
      const note = await createNote(event);

      await request()
        .patch(`/api/v1/events/${event.id}/notes/${note.id}`)
        .send({ title: { default: 'Changed' } })
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });
  });

  describe('DELETE /:noteId', () => {
    it('removes the note', async () => {
      const { event, accessToken } = await createEventWithManager();
      const note = await createNote(event);

      await request()
        .delete(`/api/v1/events/${event.id}/notes/${note.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      expect(
        await prisma.eventNote.findUnique({ where: { id: note.id } }),
      ).toBeNull();
    });

    it('refuses a viewer', async () => {
      const { event, accessToken } = await createEventWithManager('VIEWER');
      const note = await createNote(event);

      await request()
        .delete(`/api/v1/events/${event.id}/notes/${note.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });
  });
});
