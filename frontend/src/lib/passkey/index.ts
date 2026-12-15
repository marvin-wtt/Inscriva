import {
  browserSupportsWebAuthn,
  browserSupportsWebAuthnAutofill,
  getBrowserCapabilities,
  WebAuthnError,
} from '@simplewebauthn/browser';

export {
  startAuthentication,
  startRegistration,
  WebAuthnAbortService,
} from '@simplewebauthn/browser';

export const passkeysSupported = (): boolean => browserSupportsWebAuthn();

export const passkeyAutofillSupported = (): Promise<boolean> =>
  browserSupportsWebAuthnAutofill();

/** Creating a passkey silently, right after a password sign-in. */
export async function passkeyAutoRegisterSupported(): Promise<boolean> {
  if (!browserSupportsWebAuthn()) {
    return false;
  }

  try {
    return (await getBrowserCapabilities()).conditionalCreate === 'supported';
  } catch {
    return false;
  }
}

/**
 * The user closed the browser's prompt, or another ceremony replaced this
 * one: nothing to report.
 */
export function isPasskeyCeremonyCancelled(error: unknown): boolean {
  if (error instanceof WebAuthnError) {
    return (
      error.code === 'ERROR_CEREMONY_ABORTED' ||
      error.name === 'NotAllowedError' ||
      error.name === 'AbortError'
    );
  }

  return (
    error instanceof Error &&
    (error.name === 'NotAllowedError' || error.name === 'AbortError')
  );
}

/** The browser already holds a passkey for this account. */
export function isPasskeyAlreadyRegistered(error: unknown): boolean {
  return (
    error instanceof WebAuthnError &&
    error.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED'
  );
}
