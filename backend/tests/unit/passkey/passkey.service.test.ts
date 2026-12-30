import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mock } from 'vitest-mock-extended';
import { modelMock } from '../utils/orm-mock.js';
import type { RecoveryCodeService } from '#app/recoveryCode/recovery-code.service';
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
  VerifiedAuthenticationResponse,
  VerifiedRegistrationResponse,
} from '@simplewebauthn/server';
import type { User, UserPasskey } from '#generated/prisma/client.js';
import type { AppConfig } from '#config';
import ApiError from '#core/router/ApiError';
import { createHash } from 'node:crypto';

const webauthn = {
  verifyRegistrationResponse: vi.fn(),
  verifyAuthenticationResponse: vi.fn(),
};
const userPasskey = modelMock();
const passkeyChallenge = modelMock();

vi.mock('#core/database/orm.client', () => ({
  models: () => ({
    UserPasskey: userPasskey,
    PasskeyChallenge: passkeyChallenge,
  }),
  ormTransaction: (fn: () => Promise<unknown>) => fn(),
}));

// Option generation stays real; only the cryptographic verification is
// stubbed, since a valid signature needs a real authenticator.
vi.mock('@simplewebauthn/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@simplewebauthn/server')>()),
  verifyRegistrationResponse: (...args: unknown[]) =>
    webauthn.verifyRegistrationResponse(...args),
  verifyAuthenticationResponse: (...args: unknown[]) =>
    webauthn.verifyAuthenticationResponse(...args),
}));

const { PasskeyService } = await import('#app/passkey/passkey.service');

const ORIGIN = 'https://example.com';
const SESSION = 'browser-session';
const SESSION_HASH = createHash('sha256').update(SESSION).digest('hex');

const config = {
  webauthn: {
    rpId: 'example.com',
    rpName: 'Example',
    origins: [ORIGIN],
  },
} as AppConfig;

const user = {
  id: '01JAAAAAAAAAAAAAAAAAAAAAAA',
  name: 'Jane Doe',
  email: 'jane@example.com',
} as User;

const storedPasskey = {
  id: 'passkey-1',
  userId: user.id,
  credentialId: 'credential-1',
  publicKey: new Uint8Array([1, 2, 3]),
  counter: 4,
  transports: ['internal'],
  deviceType: 'multiDevice',
  backedUp: true,
  name: 'Laptop',
  lastUsedAt: null,
  createdAt: new Date(),
} as UserPasskey;

function clientDataJSON(challenge: string): string {
  return Buffer.from(
    JSON.stringify({
      type: 'webauthn.get',
      challenge,
      origin: ORIGIN,
    }),
  ).toString('base64url');
}

function registrationResponse(
  clientData = clientDataJSON('challenge-1'),
): RegistrationResponseJSON {
  return {
    id: 'credential-1',
    rawId: 'credential-1',
    type: 'public-key',
    clientExtensionResults: {},
    response: { clientDataJSON: clientData, attestationObject: '' },
  };
}

function authenticationResponse(
  clientData = clientDataJSON('challenge-1'),
  userHandle?: string,
): AuthenticationResponseJSON {
  return {
    id: 'credential-1',
    rawId: 'credential-1',
    type: 'public-key',
    clientExtensionResults: {},
    response: {
      clientDataJSON: clientData,
      authenticatorData: '',
      signature: '',
      userHandle,
    },
  };
}

const verifiedRegistration: VerifiedRegistrationResponse = {
  verified: true,
  registrationInfo: {
    fmt: 'none',
    aaguid: '00000000-0000-0000-0000-000000000000',
    credential: {
      id: 'credential-1',
      publicKey: new Uint8Array([1, 2, 3]),
      counter: 0,
      transports: ['internal', 'hybrid'],
    },
    credentialType: 'public-key',
    attestationObject: new Uint8Array(),
    userVerified: true,
    credentialDeviceType: 'multiDevice',
    credentialBackedUp: true,
    origin: ORIGIN,
  },
};

const verifiedAuthentication: VerifiedAuthenticationResponse = {
  verified: true,
  authenticationInfo: {
    credentialID: 'credential-1',
    newCounter: 5,
    userVerified: true,
    credentialDeviceType: 'multiDevice',
    credentialBackedUp: true,
    origin: ORIGIN,
    rpID: config.webauthn.rpId,
  },
};

async function expectApiError(promise: Promise<unknown>, statusCode: number) {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect((error as ApiError).statusCode).toBe(statusCode);
}

describe('PasskeyService', () => {
  const service = new PasskeyService(config, mock<RecoveryCodeService>());

  beforeEach(() => {
    vi.clearAllMocks();
    userPasskey.all.mockResolvedValue([]);
    userPasskey.updateFirst.mockResolvedValue(storedPasskey);
  });

  describe('generateRegistrationOptions', () => {
    it('requires a discoverable, user-verified credential', async () => {
      userPasskey.all.mockResolvedValue([]);

      const options = await service.generateRegistrationOptions(user);

      expect(options.rp).toEqual({ id: 'example.com', name: 'Example' });
      expect(options.user.name).toBe(user.email);
      expect(options.authenticatorSelection).toMatchObject({
        residentKey: 'required',
        userVerification: 'required',
      });
    });

    it("excludes the user's existing passkeys", async () => {
      userPasskey.all.mockResolvedValue([storedPasskey] as never);

      const options = await service.generateRegistrationOptions(user);

      expect(options.excludeCredentials).toEqual([
        expect.objectContaining({
          id: 'credential-1',
          transports: ['internal'],
        }),
      ]);
    });

    it('refuses more passkeys once the limit is reached', async () => {
      userPasskey.all.mockResolvedValue(
        Array.from({ length: 20 }, () => storedPasskey) as never,
      );

      await expectApiError(service.generateRegistrationOptions(user), 409);
      expect(passkeyChallenge.create).not.toHaveBeenCalled();
    });

    it('replaces any pending registration challenge of the user', async () => {
      userPasskey.all.mockResolvedValue([]);

      const options = await service.generateRegistrationOptions(user);

      expect(passkeyChallenge.where).toHaveBeenCalledWith({
        userId: user.id,
        type: 'REGISTRATION',
      });
      expect(passkeyChallenge.create).toHaveBeenCalledWith({
        challenge: options.challenge,
        type: 'REGISTRATION',
        userId: user.id,
        expiresAt: expect.any(Date),
      });
    });
  });

  describe('verifyRegistration', () => {
    it('stores the verified credential', async () => {
      passkeyChallenge.deleteAndCount.mockResolvedValue(1);
      webauthn.verifyRegistrationResponse.mockResolvedValue(
        verifiedRegistration,
      );

      await service.verifyRegistration(user, registrationResponse(), 'Laptop');

      expect(webauthn.verifyRegistrationResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          expectedChallenge: 'challenge-1',
          expectedOrigin: [ORIGIN],
          expectedRPID: 'example.com',
          requireUserVerification: true,
        }),
      );
      expect(userPasskey.create).toHaveBeenCalledWith({
        userId: user.id,
        credentialId: 'credential-1',
        publicKey: new Uint8Array([1, 2, 3]),
        counter: 0,
        transports: ['internal', 'hybrid'],
        deviceType: 'multiDevice',
        backedUp: true,
        name: 'Laptop',
      });
    });

    it("consumes only the user's unexpired registration challenge", async () => {
      passkeyChallenge.deleteAndCount.mockResolvedValue(1);
      webauthn.verifyRegistrationResponse.mockResolvedValue(
        verifiedRegistration,
      );

      await service.verifyRegistration(user, registrationResponse(), 'Laptop');

      expect(passkeyChallenge.where).toHaveBeenCalledWith({
        challenge: 'challenge-1',
        type: 'REGISTRATION',
        userId: user.id,
      });
    });

    it('rejects a challenge that is unknown, expired or already used', async () => {
      passkeyChallenge.deleteAndCount.mockResolvedValue(0);

      await expectApiError(
        service.verifyRegistration(user, registrationResponse(), 'Laptop'),
        400,
      );
      expect(webauthn.verifyRegistrationResponse).not.toHaveBeenCalled();
      expect(userPasskey.create).not.toHaveBeenCalled();
    });

    it('rejects malformed client data without touching challenges', async () => {
      await expectApiError(
        service.verifyRegistration(
          user,
          registrationResponse('not-json'),
          'Laptop',
        ),
        400,
      );
      expect(passkeyChallenge.deleteAndCount).not.toHaveBeenCalled();
    });

    it('rejects a response that fails verification', async () => {
      passkeyChallenge.deleteAndCount.mockResolvedValue(1);
      webauthn.verifyRegistrationResponse.mockResolvedValue({
        verified: false,
      });

      await expectApiError(
        service.verifyRegistration(user, registrationResponse(), 'Laptop'),
        400,
      );
      expect(userPasskey.create).not.toHaveBeenCalled();
    });

    it('rejects a response the library throws on', async () => {
      passkeyChallenge.deleteAndCount.mockResolvedValue(1);
      webauthn.verifyRegistrationResponse.mockRejectedValue(
        new Error('Unexpected registration response origin'),
      );

      await expectApiError(
        service.verifyRegistration(user, registrationResponse(), 'Laptop'),
        400,
      );
      expect(userPasskey.create).not.toHaveBeenCalled();
    });
  });

  describe('generateAuthenticationOptions', () => {
    it('stores a challenge bound to the browser session, not a user', async () => {
      const options = await service.generateAuthenticationOptions(SESSION);

      expect(options.rpId).toBe('example.com');
      expect(options.userVerification).toBe('required');
      expect(options.allowCredentials).toBeUndefined();
      expect(passkeyChallenge.create).toHaveBeenCalledWith({
        challenge: options.challenge,
        type: 'AUTHENTICATION',
        sessionHash: SESSION_HASH,
        expiresAt: expect.any(Date),
      });
    });
  });

  describe('verifyAuthentication', () => {
    it('verifies against the stored credential and returns its owner', async () => {
      passkeyChallenge.deleteAndCount.mockResolvedValue(1);
      userPasskey.first.mockResolvedValue({
        ...storedPasskey,
        user,
      } as never);
      webauthn.verifyAuthenticationResponse.mockResolvedValue(
        verifiedAuthentication,
      );

      const result = await service.verifyAuthentication(
        authenticationResponse(),
        SESSION,
      );

      expect(result).toBe(user);
      expect(passkeyChallenge.where).toHaveBeenCalledWith({
        challenge: 'challenge-1',
        type: 'AUTHENTICATION',
        userId: null,
        sessionHash: SESSION_HASH,
      });
      expect(webauthn.verifyAuthenticationResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          expectedChallenge: 'challenge-1',
          requireUserVerification: true,
          credential: {
            id: 'credential-1',
            publicKey: storedPasskey.publicKey,
            counter: 4,
            transports: ['internal'],
          },
        }),
      );
    });

    it('records the new counter and last use', async () => {
      passkeyChallenge.deleteAndCount.mockResolvedValue(1);
      userPasskey.first.mockResolvedValue({
        ...storedPasskey,
        user,
      } as never);
      webauthn.verifyAuthenticationResponse.mockResolvedValue(
        verifiedAuthentication,
      );

      await service.verifyAuthentication(authenticationResponse(), SESSION);

      expect(userPasskey.where).toHaveBeenCalledWith({ id: 'passkey-1' });
      expect(userPasskey.updateFirst).toHaveBeenCalledWith({
        counter: 5,
        backedUp: true,
        lastUsedAt: expect.any(Date),
      });
    });

    it('rejects a challenge that is unknown, expired or already used', async () => {
      passkeyChallenge.deleteAndCount.mockResolvedValue(0);

      await expectApiError(
        service.verifyAuthentication(authenticationResponse(), SESSION),
        401,
      );
      expect(userPasskey.first).not.toHaveBeenCalled();
    });

    it('rejects an unknown credential', async () => {
      passkeyChallenge.deleteAndCount.mockResolvedValue(1);
      userPasskey.first.mockResolvedValue(null);

      await expectApiError(
        service.verifyAuthentication(authenticationResponse(), SESSION),
        401,
      );
      expect(webauthn.verifyAuthenticationResponse).not.toHaveBeenCalled();
    });

    it('rejects an assertion the library throws on, such as a counter regression', async () => {
      passkeyChallenge.deleteAndCount.mockResolvedValue(1);
      userPasskey.first.mockResolvedValue({
        ...storedPasskey,
        user,
      } as never);
      webauthn.verifyAuthenticationResponse.mockRejectedValue(
        new Error('Response counter value 3 was lower than expected 4'),
      );

      await expectApiError(
        service.verifyAuthentication(authenticationResponse(), SESSION),
        401,
      );
      expect(userPasskey.updateFirst).not.toHaveBeenCalled();
    });

    it('rejects an assertion that fails verification', async () => {
      passkeyChallenge.deleteAndCount.mockResolvedValue(1);
      userPasskey.first.mockResolvedValue({
        ...storedPasskey,
        user,
      } as never);
      webauthn.verifyAuthenticationResponse.mockResolvedValue({
        ...verifiedAuthentication,
        verified: false,
      });

      await expectApiError(
        service.verifyAuthentication(authenticationResponse(), SESSION),
        401,
      );
      expect(userPasskey.updateFirst).not.toHaveBeenCalled();
    });

    it('rejects a user handle that is not the credential owner', async () => {
      passkeyChallenge.deleteAndCount.mockResolvedValue(1);
      userPasskey.first.mockResolvedValue({
        ...storedPasskey,
        user,
      } as never);

      await expectApiError(
        service.verifyAuthentication(
          authenticationResponse(
            clientDataJSON('challenge-1'),
            Buffer.from('someone-else').toString('base64url'),
          ),
          SESSION,
        ),
        401,
      );
      expect(webauthn.verifyAuthenticationResponse).not.toHaveBeenCalled();
    });

    it("accepts the owner's user handle", async () => {
      passkeyChallenge.deleteAndCount.mockResolvedValue(1);
      userPasskey.first.mockResolvedValue({
        ...storedPasskey,
        user,
      } as never);
      webauthn.verifyAuthenticationResponse.mockResolvedValue(
        verifiedAuthentication,
      );

      const result = await service.verifyAuthentication(
        authenticationResponse(
          clientDataJSON('challenge-1'),
          Buffer.from(user.id).toString('base64url'),
        ),
        SESSION,
      );

      expect(result).toBe(user);
    });

    it('rejects malformed client data with the same error', async () => {
      await expectApiError(
        service.verifyAuthentication(
          authenticationResponse('not-json'),
          SESSION,
        ),
        401,
      );
    });
  });

  describe('renamePasskey', () => {
    it("renames only the user's own passkey", async () => {
      await service.renamePasskey(user.id, 'passkey-1', 'Phone');

      expect(userPasskey.where).toHaveBeenCalledWith({
        id: 'passkey-1',
        userId: user.id,
      });
      expect(userPasskey.updateFirst).toHaveBeenCalledWith({ name: 'Phone' });
    });

    it("refuses another user's passkey", async () => {
      userPasskey.updateFirst.mockResolvedValue(null);

      await expectApiError(
        service.renamePasskey('other-user', 'passkey-1', 'Phone'),
        404,
      );
    });
  });

  describe('deletePasskey', () => {
    it("deletes only the user's own passkey", async () => {
      userPasskey.deleteAndCount.mockResolvedValue(1);

      await service.deletePasskey(user.id, 'passkey-1');

      expect(userPasskey.where).toHaveBeenCalledWith({
        id: 'passkey-1',
        userId: user.id,
      });
    });

    it("refuses another user's passkey", async () => {
      userPasskey.deleteAndCount.mockResolvedValue(0);

      await expectApiError(
        service.deletePasskey('other-user', 'passkey-1'),
        404,
      );
    });
  });
});
