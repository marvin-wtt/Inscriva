import { describe, expect, it } from 'vitest';
import {
  EventFactory,
  UserFactory,
} from '../../../database/factories/index.js';
import { EMAIL_TAKEN } from '@inscriva/common/entities';
import { request } from '../utils/request.js';
import { createEmailToken, generateAccessToken } from './utils/token.js';
import { TokenType } from '#generated/prisma/client.js';
import prisma from '../utils/prisma.js';
import { mailedToken, mailer } from '../utils/mail.js';

const NEW_EMAIL = 'new-address@example.com';

const expectMailTo = (address: string) => {
  expect(mailer.sendMail).toHaveBeenCalledWith(
    expect.objectContaining({ to: expect.objectContaining({ address }) }),
  );
};

const requestChange = async (accessToken: string) => {
  await request()
    .patch('/api/v1/profile/')
    .auth(accessToken, { type: 'bearer' })
    .send({ email: NEW_EMAIL })
    .expect(200);
};

const confirm = (token: string) =>
  request().post('/api/v1/auth/confirm-email-change').send({ token });

describe('email change', () => {
  it('should keep the address until the new one is confirmed', async () => {
    const user = await UserFactory.create({ password: 'password' });
    const accessToken = await generateAccessToken(user);

    await requestChange(accessToken);

    const unchanged = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(unchanged.email).toBe(user.email);
    expectMailTo(NEW_EMAIL);
  });

  it('should switch to the new address once confirmed', async () => {
    const user = await UserFactory.create({ password: 'password' });
    const accessToken = await generateAccessToken(user);
    const otherDevice = await generateAccessToken(user);
    await requestChange(accessToken);

    await confirm(mailedToken(NEW_EMAIL)).expect(204);

    const changed = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(changed.email).toBe(NEW_EMAIL);
    expect(changed.emailVerified).toBe(true);
    await request()
      .get('/api/v1/profile/')
      .auth(otherDevice, { type: 'bearer' })
      .expect(401);
    // The old address is told, in case it wasn't the owner
    expectMailTo(user.email);
  });

  it('should void links mailed to the old address', async () => {
    const user = await UserFactory.create({ password: 'password' });
    const resetToken = await createEmailToken(user, TokenType.RESET_PASSWORD);
    await requestChange(await generateAccessToken(user));

    await confirm(mailedToken(NEW_EMAIL)).expect(204);

    await request()
      .post('/api/v1/auth/reset-password/')
      .send({
        token: resetToken,
        email: NEW_EMAIL,
        password: 'Lantern-Harbor-41',
      })
      .expect(400);
  });

  it('should accept a confirmation link only once', async () => {
    const user = await UserFactory.create({ password: 'password' });
    await requestChange(await generateAccessToken(user));
    const token = mailedToken(NEW_EMAIL);

    await confirm(token).expect(204);
    await confirm(token).expect(400);
  });

  it('should answer a request for a taken address like any other', async () => {
    await UserFactory.create({ email: NEW_EMAIL });
    const user = await UserFactory.create({ password: 'password' });

    await requestChange(await generateAccessToken(user));

    expectMailTo(NEW_EMAIL);
  });

  it('should refuse to confirm an address another account uses', async () => {
    const user = await UserFactory.create({ password: 'password' });
    await requestChange(await generateAccessToken(user));
    await UserFactory.create({ email: NEW_EMAIL });

    const { body } = await confirm(mailedToken(NEW_EMAIL)).expect(400);

    expect(body.errorCode).toBe(EMAIL_TAKEN);
    const unchanged = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(unchanged.email).toBe(user.email);
  });

  it('should claim pending invitations to the new address', async () => {
    const user = await UserFactory.create({ password: 'password' });
    const event = await EventFactory.create();
    const invited = await prisma.eventManager.create({
      data: {
        event: { connect: { id: event.id } },
        role: 'COUNSELOR',
        invitation: { create: { email: NEW_EMAIL } },
      },
    });
    await requestChange(await generateAccessToken(user));

    await confirm(mailedToken(NEW_EMAIL)).expect(204);

    const manager = await prisma.eventManager.findUniqueOrThrow({
      where: { id: invited.id },
    });
    expect(manager.userId).toBe(user.id);
  });
});

describe('security notices', () => {
  it('should mail the user when the password changes', async () => {
    const user = await UserFactory.create({ password: 'password' });

    await request()
      .patch('/api/v1/profile/')
      .auth(await generateAccessToken(user), { type: 'bearer' })
      .send({ password: 'a-new-secret-2026' })
      .expect(200);

    expectMailTo(user.email);
  });
});
