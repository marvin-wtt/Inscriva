import { describe, expect, it } from 'vitest';
import {
  BedFactory,
  EventFactory,
  EventManagerFactory,
  RegistrationFactory,
  RoomFactory,
  UserFactory,
} from '../../../database/factories/index.js';
import { generateAccessToken } from './utils/token.js';
import { Event, Room } from '#generated/prisma/client.js';
import { request } from '../utils/request.js';
import prisma from '../utils/prisma.js';
import { ulid } from 'ulidx';

describe('/api/v1/events/:eventId/rooms/:roomId/beds', () => {
  const createEventWithManagerAndToken = async (role = 'DIRECTOR') => {
    const event = await EventFactory.create();
    const user = await UserFactory.create();
    const manager = await EventManagerFactory.create({
      event: { connect: { id: event.id } },
      user: { connect: { id: user.id } },
      role,
    });
    const accessToken = await generateAccessToken(user);

    return {
      event,
      user,
      manager,
      accessToken,
    };
  };

  const createRegistration = async (event: Event) => {
    return RegistrationFactory.create({
      event: { connect: { id: event.id } },
    });
  };

  const createRoomWithEvent = async (event: Event) => {
    return await RoomFactory.create({
      event: { connect: { id: event.id } },
    });
  };

  const createBedWithRoom = async (room: Room) => {
    return await BedFactory.create({
      room: { connect: { id: room.id } },
    });
  };

  describe('POST /api/v1/events/:eventId/rooms/:roomId/beds', () => {
    it.each([
      { role: 'DIRECTOR', expectedStatus: 201 },
      { role: 'COORDINATOR', expectedStatus: 201 },
      { role: 'COUNSELOR', expectedStatus: 403 },
      { role: 'VIEWER', expectedStatus: 403 },
    ])(
      'should respond with `$expectedStatus` status code when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } =
          await createEventWithManagerAndToken(role);
        const room = await createRoomWithEvent(event);

        const response = await request()
          .post(`/api/v1/events/${event.id}/rooms/${room.id}/beds`)
          .send()
          .auth(accessToken, { type: 'bearer' })
          .expect(expectedStatus);

        if (expectedStatus === 201) {
          expect(response.body).toHaveProperty('data.id');
          expect(response.body).toHaveProperty('data.registrationId', null);

          const bedCount = await prisma.bed.count();
          expect(bedCount).toBeGreaterThan(0);
        }
      },
    );

    it('should respond with `201` status code when provided with registration id', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const room = await createRoomWithEvent(event);
      const registration = await createRegistration(event);

      const data = {
        registrationId: registration.id,
      };

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/rooms/${room.id}/beds`)
        .send(data)
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expect(body).toHaveProperty('data.id');
      expect(body).toHaveProperty('data.registrationId', registration.id);

      const bedCount = await prisma.bed.count();
      expect(bedCount).toBe(1);
    });

    it('should respond with `100` status code when provided with invalid registration id', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const room = await createRoomWithEvent(event);

      const data = {
        registrationId: ulid(),
      };

      await request()
        .post(`/api/v1/events/${event.id}/rooms/${room.id}/beds`)
        .send(data)
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it('should respond with `403` status code when user is not event manager', async () => {
      const event = await EventFactory.create();
      const room = await createRoomWithEvent(event);
      const accessToken = await generateAccessToken(await UserFactory.create());

      const data = {
        name: 'Room 1',
        capacity: 5,
      };

      await request()
        .post(`/api/v1/events/${event.id}/rooms/${room.id}/beds`)
        .send(data)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);

      const count = await prisma.bed.count();
      expect(count).toBe(0);
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      const event = await EventFactory.create();
      const room = await createRoomWithEvent(event);

      const data = {
        name: 'Room 1',
        capacity: 5,
      };

      await request()
        .post(`/api/v1/events/${event.id}/rooms/${room.id}/beds`)
        .send(data)
        .expect(401);

      const count = await prisma.bed.count();
      expect(count).toBe(0);
    });
  });

  describe('PATCH /api/v1/events/:eventId/rooms/:roomId/beds/:bedId', () => {
    it.each([
      { role: 'DIRECTOR', expectedStatus: 200 },
      { role: 'COORDINATOR', expectedStatus: 200 },
      { role: 'COUNSELOR', expectedStatus: 200 },
      { role: 'VIEWER', expectedStatus: 403 },
    ])(
      'should respond with `$expectedStatus` status code when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } =
          await createEventWithManagerAndToken(role);
        const room = await createRoomWithEvent(event);
        const bed = await createBedWithRoom(room);
        const registration = await createRegistration(event);

        const data = {
          registrationId: registration.id,
        };

        const response = await request()
          .patch(`/api/v1/events/${event.id}/rooms/${room.id}/beds/${bed.id}`)
          .send(data)
          .auth(accessToken, { type: 'bearer' })
          .expect(expectedStatus);

        if (expectedStatus === 200) {
          expect(response.body).toHaveProperty(
            'data.registrationId',
            registration.id,
          );

          const updatedBed = await prisma.bed.findFirst();
          expect(updatedBed).toBeDefined();
          expect(updatedBed).toHaveProperty('registrationId', registration.id);
        }
      },
    );

    it('should respond with `200` status code when registrationId is null', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const room = await createRoomWithEvent(event);
      const bed = await createBedWithRoom(room);

      const data = {
        registrationId: null,
      };

      const response = await request()
        .patch(`/api/v1/events/${event.id}/rooms/${room.id}/beds/${bed.id}`)
        .send(data)
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(response.body).toHaveProperty('data.registrationId', null);

      const updatedBed = await prisma.bed.findFirst();
      expect(updatedBed).toBeDefined();
      expect(updatedBed).toHaveProperty('registrationId', null);
    });

    it('should respond with `400` status code when registration id is invalid', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const room = await createRoomWithEvent(event);
      const bed = await createBedWithRoom(room);

      const data = {
        registrationId: ulid(),
      };

      await request()
        .patch(`/api/v1/events/${event.id}/rooms/${room.id}/beds/${bed.id}`)
        .send(data)
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it('should respond with `403` status code when user is not event manager', async () => {
      const event = await EventFactory.create();
      const room = await createRoomWithEvent(event);
      const bed = await createBedWithRoom(room);
      const accessToken = await generateAccessToken(await UserFactory.create());

      const data = {
        name: 'Updated Room',
      };

      await request()
        .patch(`/api/v1/events/${event.id}/rooms/${room.id}/beds/${bed.id}`)
        .send(data)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `403` status code when user is not event manager an resource does not exist', async () => {
      const event = await EventFactory.create();
      const accessToken = await generateAccessToken(await UserFactory.create());

      const roomId = ulid();
      const bedId = ulid();

      const data = {
        name: 'Updated Room',
      };

      await request()
        .patch(`/api/v1/events/${event.id}/rooms/${roomId}/beds/${bedId}`)
        .send(data)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      const event = await EventFactory.create();
      const room = await createRoomWithEvent(event);
      const bed = await createBedWithRoom(room);

      await request()
        .patch(`/api/v1/events/${event.id}/rooms/${room.id}/beds/${bed.id}`)
        .send()
        .expect(401);

      const count = await prisma.bed.count();
      expect(count).toBe(1);
    });
  });

  describe('POST /api/v1/events/:eventId/rooms/:roomId/beds/:bedId/swap', () => {
    const createOccupiedBed = async (event: Event) => {
      const room = await createRoomWithEvent(event);
      const registration = await createRegistration(event);
      const bed = await BedFactory.create({
        room: { connect: { id: room.id } },
        registration: { connect: { id: registration.id } },
      });
      return { room, bed, registration };
    };

    const swap = (
      eventId: string,
      roomId: string,
      bedId: string,
      otherBedId: string,
      accessToken: string,
    ) =>
      request()
        .post(`/api/v1/events/${eventId}/rooms/${roomId}/beds/${bedId}/swap`)
        .send({ bedId: otherBedId })
        .auth(accessToken, { type: 'bearer' });

    it.each([
      { role: 'DIRECTOR', expectedStatus: 204 },
      { role: 'COORDINATOR', expectedStatus: 204 },
      { role: 'COUNSELOR', expectedStatus: 204 },
      { role: 'VIEWER', expectedStatus: 403 },
    ])(
      'should respond with `$expectedStatus` status code when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } =
          await createEventWithManagerAndToken(role);
        const a = await createOccupiedBed(event);
        const b = await createOccupiedBed(event);

        await swap(event.id, a.room.id, a.bed.id, b.bed.id, accessToken).expect(
          expectedStatus,
        );
      },
    );

    it('should exchange the occupants of both beds', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const a = await createOccupiedBed(event);
      const b = await createOccupiedBed(event);

      await swap(event.id, a.room.id, a.bed.id, b.bed.id, accessToken).expect(
        204,
      );

      const [bedA, bedB] = await Promise.all([
        prisma.bed.findUnique({ where: { id: a.bed.id } }),
        prisma.bed.findUnique({ where: { id: b.bed.id } }),
      ]);
      expect(bedA?.registrationId).toBe(b.registration.id);
      expect(bedB?.registrationId).toBe(a.registration.id);
    });

    it('should move the occupant into an empty bed', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const a = await createOccupiedBed(event);
      const empty = await createBedWithRoom(await createRoomWithEvent(event));

      await swap(event.id, a.room.id, a.bed.id, empty.id, accessToken).expect(
        204,
      );

      const moved = await prisma.bed.findUnique({ where: { id: empty.id } });
      const left = await prisma.bed.findUnique({ where: { id: a.bed.id } });
      expect(moved?.registrationId).toBe(a.registration.id);
      expect(left?.registrationId).toBeNull();
    });

    it.each([
      { case: 'of another event', foreign: true },
      { case: 'that does not exist', foreign: false },
    ])('should respond with `400` for a bed $case', async ({ foreign }) => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const a = await createOccupiedBed(event);
      const otherBedId = foreign
        ? (await createOccupiedBed(await EventFactory.create())).bed.id
        : ulid();

      await swap(event.id, a.room.id, a.bed.id, otherBedId, accessToken).expect(
        400,
      );

      const unchanged = await prisma.bed.findUnique({
        where: { id: a.bed.id },
      });
      expect(unchanged?.registrationId).toBe(a.registration.id);
    });

    it('should respond with `400` when a bed swaps with itself', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const a = await createOccupiedBed(event);

      await swap(event.id, a.room.id, a.bed.id, a.bed.id, accessToken).expect(
        400,
      );
    });
  });

  describe('DELETE /api/v1/events/:eventId/rooms/:roomId/beds/:bedId', () => {
    it.each([
      { role: 'DIRECTOR', expectedStatus: 204 },
      { role: 'COORDINATOR', expectedStatus: 204 },
      { role: 'COUNSELOR', expectedStatus: 403 },
      { role: 'VIEWER', expectedStatus: 403 },
    ])(
      'should respond with `$expectedStatus` status code when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } =
          await createEventWithManagerAndToken(role);
        const room = await createRoomWithEvent(event);
        const bed = await createBedWithRoom(room);
        const otherBed = await createBedWithRoom(room);

        await request()
          .delete(`/api/v1/events/${event.id}/rooms/${room.id}/beds/${bed.id}`)
          .send()
          .auth(accessToken, { type: 'bearer' })
          .expect(expectedStatus);

        if (expectedStatus === 204) {
          const count = await prisma.bed.count();
          expect(count).toBe(1);

          const remainingBed = await prisma.bed.findFirst();
          expect(remainingBed?.id).toBe(otherBed.id);
        } else {
          const count = await prisma.bed.count();
          expect(count).toBe(2);
        }
      },
    );

    it('should respond with `409` status code when the bed is occupied', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const room = await createRoomWithEvent(event);
      const registration = await createRegistration(event);
      const bed = await BedFactory.create({
        room: { connect: { id: room.id } },
        registration: { connect: { id: registration.id } },
      });

      await request()
        .delete(`/api/v1/events/${event.id}/rooms/${room.id}/beds/${bed.id}`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(409);

      const remaining = await prisma.bed.findUnique({ where: { id: bed.id } });
      expect(remaining?.registrationId).toBe(registration.id);
    });

    it('should respond with `403` status code when user is not event manager', async () => {
      const event = await EventFactory.create();
      const room = await createRoomWithEvent(event);
      const bed = await createBedWithRoom(room);
      const accessToken = await generateAccessToken(await UserFactory.create());

      await request()
        .delete(`/api/v1/events/${event.id}/rooms/${room.id}/beds/${bed.id}`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(403);

      const count = await prisma.bed.count();
      expect(count).toBe(1);
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      const event = await EventFactory.create();
      const room = await createRoomWithEvent(event);
      const bed = await createBedWithRoom(room);

      await request()
        .delete(`/api/v1/events/${event.id}/rooms/${room.id}/beds/${bed.id}`)
        .send()
        .expect(401);

      const count = await prisma.bed.count();
      expect(count).toBe(1);
    });
  });
});
