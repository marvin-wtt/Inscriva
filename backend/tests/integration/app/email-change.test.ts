import { describe, expect, it, vi } from 'vitest';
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

// Only its hash is stored, so the token comes from the confirmation mail
const mailedToken = (address: string): string => {
  const mail = vi
    .mocked(mailer.sendMail)
    .mock.calls.map(([sent]) => sent)
    .findLast((sent) =>
      [sent.to]
        .flat()
        .some((to) => (typeof to === 'string' ? to : to.address) === address),
    );
  const token = /token=([\w-]+)/.exec(mail?.html ?? '')?.[1];
  if (!token) {
    throw new Error(`No token mailed to ${address}`);
  }

  return token;
};

const confirm = (token: string) =>
  request().post('/api/v1/auth/email-change/confirm').send({ token });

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

  it('should accept a confirmation link only once', async () => {
    const user = await UserFactory.create({ password: 'password' });
    await requestChange(await generateAccessToken(user));
    const token = mailedToken(NEW_EMAIL);

    await confirm(token).expect(204);
    await confirm(token).expect(400);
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
