import { TokenType, User } from '#generated/prisma/client.js';
import moment from 'moment';
import jwt from 'jsonwebtoken';
import { createHash, randomBytes } from 'node:crypto';
import prisma from '../../utils/prisma.js';

export const verifyToken = (token: string) => {
  const data = jwt.verify(token, process.env.JWT_SECRET as string);

  if (typeof data === 'string') {
    throw new Error('Invalid result');
  }

  return data;
};

export const generateToken = (user: User, type: TokenType, data?: object) => {
  const payload = {
    sub: user.id,
    iat: moment().unix(),
    exp: moment().add('1', 'minutes').unix(),
    type,
    ...data,
  };

  return jwt.sign(payload, process.env.JWT_SECRET as string);
};

export const generateExpiredToken = (
  user: User,
  type: TokenType,
  data?: object,
) => {
  return generateToken(user, type, {
    iat: moment().subtract('1', 'week').unix(),
    exp: moment().subtract('6', 'days').unix(),
    ...data,
  });
};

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

export const generateOTPToken = (user: User) => {
  return generateToken(user, TokenType.RESTRICTED_ACCESS, {
    scope: 'OTP',
  });
};

export const generateSendVerifyEmailToken = (user: User) => {
  return generateToken(user, TokenType.RESTRICTED_ACCESS, {
    scope: 'SEND_VERIFY_EMAIL',
  });
};

// An emailed link's token, stored hashed like the app does; returns the value
// the link carries.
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
