import { describe, expect, it } from 'vitest';
import { UserFactory } from '../../../prisma/factories/index.js';
import { request } from '../utils/request.js';
import { generateAccessToken } from './utils/token.js';
import prisma from '../utils/prisma.js';
import { mailer } from '../utils/mail.js';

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

const storedToken = async (
  userId: string,
  type: 'CHANGE_EMAIL' | 'REVERT_EMAIL_CHANGE',
) => {
  const { token } = await prisma.token.findFirstOrThrow({
    where: { userId, type },
  });
  return token;
};

const confirm = (token: string) =>
  request().post('/api/v1/auth/email-change/confirm').send({ token });

const revert = (token: string) =>
  request().post('/api/v1/auth/email-change/revert').send({ token });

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
    expectMailTo(user.email);
  });

  it('should switch to the new address once confirmed', async () => {
    const user = await UserFactory.create({ password: 'password' });
    const accessToken = await generateAccessToken(user);
    const otherDevice = await generateAccessToken(user);
    await requestChange(accessToken);

    await confirm(await storedToken(user.id, 'CHANGE_EMAIL')).expect(204);

    const changed = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(changed.email).toBe(NEW_EMAIL);
    expect(changed.emailVerified).toBe(true);
    await request()
      .get('/api/v1/profile/')
      .auth(otherDevice, { type: 'bearer' })
      .expect(401);
  });

  it('should accept a confirmation link only once', async () => {
    const user = await UserFactory.create({ password: 'password' });
    await requestChange(await generateAccessToken(user));
    const token = await storedToken(user.id, 'CHANGE_EMAIL');

    await confirm(token).expect(204);
    await confirm(token).expect(404);
  });

  it('should restore the old address and sign out everywhere when undone', async () => {
    const user = await UserFactory.create({ password: 'password' });
    const accessToken = await generateAccessToken(user);
    await requestChange(accessToken);
    await confirm(await storedToken(user.id, 'CHANGE_EMAIL')).expect(204);

    await revert(await storedToken(user.id, 'REVERT_EMAIL_CHANGE')).expect(204);

    const restored = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(restored.email).toBe(user.email);
    await request()
      .get('/api/v1/profile/')
      .auth(accessToken, { type: 'bearer' })
      .expect(401);
    expect(
      await prisma.token.count({
        where: { userId: user.id, type: 'RESET_PASSWORD', blacklisted: false },
      }),
    ).toBe(1);
  });

  it('should void a pending change when undone before it is confirmed', async () => {
    const user = await UserFactory.create({ password: 'password' });
    await requestChange(await generateAccessToken(user));
    const changeToken = await storedToken(user.id, 'CHANGE_EMAIL');

    await revert(await storedToken(user.id, 'REVERT_EMAIL_CHANGE')).expect(204);

    await confirm(changeToken).expect(404);
  });

  it('should refuse an address another account uses', async () => {
    await UserFactory.create({ email: NEW_EMAIL });
    const user = await UserFactory.create({ password: 'password' });

    await request()
      .patch('/api/v1/profile/')
      .auth(await generateAccessToken(user), { type: 'bearer' })
      .send({ email: NEW_EMAIL })
      .expect(400);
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
