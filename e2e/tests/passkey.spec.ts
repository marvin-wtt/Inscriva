import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { signIn } from '../support/auth';

// Chromium's virtual authenticator stands in for Touch ID / Windows Hello
async function addVirtualAuthenticator(page: Page) {
  const client = await page.context().newCDPSession(page);
  await client.send('WebAuthn.enable');
  await client.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
}

test.describe('Passkeys', () => {
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'Virtual authenticators need the Chrome DevTools Protocol',
  );

  test('should add a passkey and sign in with it', async ({ page }) => {
    await signIn(page, 'john@example.com');
    await page.goto('/settings/security');
    await addVirtualAuthenticator(page);

    const registered = page.waitForResponse(
      (resp) =>
        resp.url().includes('/api/v1/passkeys/registration/verify') &&
        resp.request().method() === 'POST',
    );
    await page.getByTestId('passkey-add').click();
    expect((await registered).status()).toBe(201);
    await expect(page.getByTestId('passkey')).toHaveCount(1);

    // Signed out, the same browser signs in with the passkey alone. The login
    // page offers it in the email field's autofill, which the virtual
    // authenticator answers by itself: no click needed.
    await page.context().clearCookies();
    const signedIn = page.waitForResponse(
      (resp) =>
        resp.url().includes('/api/v1/auth/passkey/verify') &&
        resp.request().method() === 'POST',
    );
    await page.goto('/login');
    expect((await signedIn).status()).toBe(200);

    await expect(page).toHaveURL(/\/management\/events$/);
  });
});
