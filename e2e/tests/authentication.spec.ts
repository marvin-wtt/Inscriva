import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { generateTotp } from '../support/totp';
import { enterTotp, SEED_TOTP_SECRET, submitTotp } from '../support/auth';
import { addVirtualAuthenticator } from '../support/passkey';
import { waitForMessageBySentTo } from '../support/maildev';

test.describe('Authentication', () => {
  test.describe('Login', () => {
    test('should log in with valid credentials', async ({ page }) => {
      await page.goto('/login');

      const loginForm = page.getByTestId('login-form');
      await loginForm.getByTestId('email').fill('john@example.com');
      await loginForm.getByTestId('password').fill('password');
      await loginForm.getByTestId('remember').click();

      const loginResponse = page.waitForResponse(
        (resp) =>
          resp.url().includes('/api/v1/auth/login') &&
          resp.request().method() === 'POST',
      );
      await loginForm.getByTestId('submit').click();
      // Every account has a second factor
      expect((await loginResponse).status()).toBe(403);

      await expect(page).toHaveURL(/\/verify-otp(\?.*)?$/);
      await enterTotp(page, 'john@example.com');
      await expect(page).toHaveURL(/\/management\/events$/);
    });

    test('should show error for invalid credentials', async ({ page }) => {
      await page.goto('/login');

      const loginForm = page.getByTestId('login-form');
      await loginForm.getByTestId('email').fill('john@example.com');
      await loginForm.getByTestId('password').fill('invalid-password');
      await loginForm.getByTestId('remember').click();

      const loginResponse = page.waitForResponse(
        (resp) =>
          resp.url().includes('/api/v1/auth/login') &&
          resp.request().method() === 'POST',
      );
      await loginForm.getByTestId('submit').click();
      expect((await loginResponse).status()).toBe(400);

      await expect(loginForm.getByTestId('error')).toBeVisible();
    });

    test('should log in with totp', async ({ page }) => {
      await page.goto('/login');

      const loginForm = page.getByTestId('login-form');
      await loginForm.getByTestId('email').fill('admin@email.com');
      await loginForm.getByTestId('password').fill('admin-password');
      await loginForm.getByTestId('remember').click();

      const loginResponse = page.waitForResponse(
        (resp) =>
          resp.url().includes('/api/v1/auth/login') &&
          resp.request().method() === 'POST',
      );
      await loginForm.getByTestId('submit').click();
      expect((await loginResponse).status()).toBe(403);

      await expect(page).toHaveURL(/\/verify-otp(\?.*)?$/);

      const totpForm = page.getByTestId('totp-form');
      const totp = await generateTotp(SEED_TOTP_SECRET);
      await totpForm
        .getByTestId('totp')
        .locator('input')
        .first()
        .pressSequentially(totp);

      const verifyResponse = page.waitForResponse(
        (resp) =>
          resp.url().includes('/api/v1/auth/verify-otp') &&
          resp.request().method() === 'POST',
      );
      await totpForm.getByTestId('submit').click();
      expect((await verifyResponse).status()).toBe(200);

      await expect(page).toHaveURL(/\/management\/events$/);
    });

    test('should show error for invalid totp', async ({ page }) => {
      await page.goto('/login');

      const loginForm = page.getByTestId('login-form');
      await loginForm.getByTestId('email').fill('admin@email.com');
      await loginForm.getByTestId('password').fill('admin-password');
      await loginForm.getByTestId('remember').click();

      const loginResponse = page.waitForResponse(
        (resp) =>
          resp.url().includes('/api/v1/auth/login') &&
          resp.request().method() === 'POST',
      );
      await loginForm.getByTestId('submit').click();
      expect((await loginResponse).status()).toBe(403);

      await expect(page).toHaveURL(/\/verify-otp(\?.*)?$/);

      const totpForm = page.getByTestId('totp-form');
      await totpForm
        .getByTestId('totp')
        .locator('input')
        .first()
        .pressSequentially('000000');

      const verifyResponse = page.waitForResponse(
        (resp) =>
          resp.url().includes('/api/v1/auth/verify-otp') &&
          resp.request().method() === 'POST',
      );
      await totpForm.getByTestId('submit').click();
      expect((await verifyResponse).status()).toBe(400);

      await expect(totpForm.getByTestId('error')).toBeVisible();
    });
  });

  test.describe('Registration', () => {
    const PASSWORD = 'Password123#';

    // Registers, confirms the address from the mail and signs in, which ends
    // on the page asking for a second factor
    async function registerAndVerify(page: Page, email: string) {
      await page.goto('/register');

      const registrationForm = page.getByTestId('registration-form');
      await registrationForm.getByTestId('name').fill('Test User');
      await registrationForm.getByTestId('email').fill(email);
      await registrationForm.getByTestId('password').fill(PASSWORD);

      const registerResponse = page.waitForResponse(
        (resp) =>
          resp.url().includes('/api/v1/auth/register') &&
          resp.request().method() === 'POST',
      );
      await registrationForm.getByTestId('submit').click();
      expect((await registerResponse).status()).toBe(201);

      await expect(page).toHaveURL(/\/login$/);

      // Unverified, the password leads to the verify-email page
      await signInWithPassword(page, email);
      await expect(page).toHaveURL(/\/verify-email$/);

      const mail = await waitForMessageBySentTo(email);
      // `setContent` reopens the current document. If the SPA still has an
      // in-flight lazy-route chunk at that moment, Firefox never fires `load`
      // for the reopened document and `setContent` hangs until the test times
      // out. Navigating away first cancels those pending requests.
      await page.goto('about:blank');
      await page.setContent(mail.html);

      const confirmLink = page.locator('.confirm-email-link a').first();
      await confirmLink.evaluate((el) => el.removeAttribute('target'));
      await confirmLink.click();
      await expect(page).toHaveURL(/\/login(\?|$)/);

      const loginForm = page.getByTestId('login-form');
      await loginForm.getByTestId('password').fill(PASSWORD);
      await loginForm.getByTestId('submit').click();

      // A new account sets up its second factor before anything else
      await expect(page).toHaveURL(/\/secure-account(\?|$)/);
      await expect(page.getByTestId('second-factor-required')).toBeVisible();
    }

    async function signInWithPassword(page: Page, email: string) {
      const loginForm = page.getByTestId('login-form');
      await loginForm.getByTestId('email').fill(email);
      await loginForm.getByTestId('password').fill(PASSWORD);
      await loginForm.getByTestId('submit').click();
    }

    // Recovery codes come with the first factor; continuing opens the app
    async function saveRecoveryCodes(page: Page) {
      const recovery = page.getByTestId('second-factor-recovery');
      await expect(recovery.getByTestId('continue')).toBeEnabled();
      await recovery.getByTestId('continue').click();
      await expect(page).toHaveURL(/\/management\/events$/);
    }

    test('should register and sign in with an authenticator app', async ({
      page,
    }) => {
      // Signing in waits for a code other than the one that turned it on
      test.slow();
      const email = 'test@example.com';
      await registerAndVerify(page, email);

      await page.getByTestId('second-factor-app').click();
      const setup = page.getByTestId('second-factor-app-form');
      const secret = (
        await setup.getByTestId('totp-secret').innerText()
      ).replace(/\s/g, '');
      await submitTotp(page, setup, email, secret);
      await saveRecoveryCodes(page);

      await page.context().clearCookies();
      await page.goto('/login');
      await signInWithPassword(page, email);
      await expect(page).toHaveURL(/\/verify-otp(\?.*)?$/);
      await enterTotp(page, email, secret);

      await expect(page).toHaveURL(/\/management\/events$/);
    });

    test('should register and sign in with a passkey', async ({
      page,
      browserName,
    }) => {
      test.skip(
        browserName !== 'chromium',
        'Virtual authenticators need the Chrome DevTools Protocol',
      );
      await registerAndVerify(page, 'test@example.com');
      // Only now: earlier, signing in with the password may save one by itself
      await addVirtualAuthenticator(page);

      await page.getByTestId('second-factor-passkey').click();
      await saveRecoveryCodes(page);

      // The login page offers the passkey in the email field's autofill,
      // which the virtual authenticator answers by itself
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

  test.describe('Password Reset', () => {
    test('should request password reset', async ({ page }) => {
      await page.goto('/forgot-password');

      const forgotPasswordForm = page.getByTestId('forgot-password-form');
      await forgotPasswordForm.getByTestId('email').fill('john@example.com');

      const forgotPasswordResponse = page.waitForResponse(
        (resp) =>
          resp.url().includes('/api/v1/auth/forgot-password') &&
          resp.request().method() === 'POST',
      );
      await forgotPasswordForm.getByTestId('submit').click();
      expect((await forgotPasswordResponse).status()).toBe(204);
      // Let the SPA settle, or Firefox aborts the `goto` below.
      await expect(page.getByTestId('forgot-password-sent')).toBeVisible();

      const email = await waitForMessageBySentTo('john@example.com');
      // See above: clear pending SPA requests so `setContent` can settle.
      await page.goto('about:blank');
      await page.setContent(email.html);

      const resetLink = page.locator('.reset-email-link a').first();
      await resetLink.evaluate((el) => el.removeAttribute('target'));
      await resetLink.click();
      await expect(page).toHaveURL(/\/reset-password(\?|$)/);

      const resetPasswordForm = page.getByTestId('reset-password-form');
      await resetPasswordForm.getByTestId('password').fill('NewPassword123#');

      const resetPasswordResponse = page.waitForResponse(
        (resp) =>
          resp.url().includes('/api/v1/auth/reset-password') &&
          resp.request().method() === 'POST',
      );
      await resetPasswordForm.getByTestId('submit').click();
      expect((await resetPasswordResponse).status()).toBe(204);

      await expect(page).toHaveURL(/\/login$/);

      const loginForm = page.getByTestId('login-form');
      await loginForm.getByTestId('email').fill('john@example.com');
      await loginForm.getByTestId('password').fill('NewPassword123#');

      const loginResponse = page.waitForResponse(
        (resp) =>
          resp.url().includes('/api/v1/auth/login') &&
          resp.request().method() === 'POST',
      );
      await loginForm.getByTestId('submit').click();
      expect((await loginResponse).status()).toBe(403);

      await expect(page).toHaveURL(/\/verify-otp(\?.*)?$/);
      await enterTotp(page, 'john@example.com');
      await expect(page).toHaveURL(/\/management\/events$/);
    });
  });
});
