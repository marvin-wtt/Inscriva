import { TokenType, User } from '#generated/prisma/client.js';
import moment from 'moment';
import { createHash, randomBytes } from 'node:crypto';
import prisma from '../../utils/prisma.js';

// A real session row, as a sign-in creates it; returns its bearer token.
// `secondFactor` defaults to a sign-in with one, as roles need it.
export const generateAccessToken = async (
  user: User,
  options: {
    remember?: boolean;
    authenticatedAt?: Date;
    secondFactor?: boolean;
  } = {},
) => {
  const token = randomBytes(32).toString('base64url');
  await prisma.session.create({
    data: {
      userId: user.id,
      tokenHash: hashSessionToken(token),
      remember: options.remember ?? false,
      authenticatedAt: options.authenticatedAt,
      secondFactor: options.secondFactor ?? true,
    },
  });

  return token;
};

// A session that signed in long enough ago to need `POST /auth/confirm`
export const generateStaleAccessToken = (user: User) =>
  generateAccessToken(user, {
    authenticatedAt: moment().subtract(1, 'hour').toDate(),
  });

export const hashSessionToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export const generateOTPToken = (user: User) =>
  createEmailToken(user, TokenType.TOTP_STEP);

export const generateSendVerifyEmailToken = (user: User) =>
  createEmailToken(user, TokenType.RESEND_VERIFICATION);

/** The stored token a value stands for, if any. */
export const findStoredToken = (token: string) =>
  prisma.token.findUnique({ where: { tokenHash: hashSessionToken(token) } });

// A token stored hashed like the app does; returns the value it stands for.
export const createEmailToken = async (
  user: User,
  type: TokenType,
  { expired = false }: { expired?: boolean } = {},
) => {
  const token = randomBytes(32).toString('base64url');
  await prisma.token.create({
    data: {
      userId: user.id,
      tokenHash: hashSessionToken(token),
      type,
      expiresAt: moment()
        .add(expired ? -1 : 1, 'hour')
        .toDate(),
    },
  });

  return token;
};
