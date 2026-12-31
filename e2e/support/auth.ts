import { expect, type Locator, type Page } from '@playwright/test';
import { generateTotp } from './totp';

/** Every seeded account shares it (`backend/database/seeders/ids.ts`). */
export const SEED_TOTP_SECRET = 'TMRUI6PADI7DGPJF5DPMLCWSXW32MKXM';

const STEP_MS = 30_000;

// The server takes each code once per account, so a second sign-in in the
// same test waits for the next one. Keyed by page: the seed resets per test.
const usedSteps = new WeakMap<Page, Map<string, number>>();

/** Types the authenticator code on the verify-otp page. */
export async function enterTotp(
  page: Page,
  email: string,
  secret = SEED_TOTP_SECRET,
): Promise<void> {
  await submitTotp(page, page.getByTestId('totp-form'), email, secret);
}

/** Types the current code into a form's `totp` input and submits it. */
export async function submitTotp(
  page: Page,
  form: Locator,
  email: string,
  secret: string,
): Promise<void> {
  const steps = usedSteps.get(page) ?? new Map<string, number>();
  usedSteps.set(page, steps);

  if (steps.get(email) === Math.floor(Date.now() / STEP_MS)) {
    await page.waitForTimeout(STEP_MS - (Date.now() % STEP_MS) + 100);
  }
  steps.set(email, Math.floor(Date.now() / STEP_MS));

  await form
    .getByTestId('totp')
    .locator('input')
    .first()
    .pressSequentially(await generateTotp(secret));
  await form.getByTestId('submit').click();
}

/** Signs a seeded account in with password and authenticator code. */
export async function signIn(
  page: Page,
  email: string,
  password = 'password',
): Promise<void> {
  await page.goto('/login');
  const loginForm = page.getByTestId('login-form');
  const emailInput = loginForm.getByTestId('email');
  // Disabled until the initial session check settles
  await expect(emailInput).toBeEnabled();
  await emailInput.fill(email);
  await loginForm.getByTestId('password').fill(password);

  await loginForm.getByTestId('submit').click();
  await expect(page).toHaveURL(/\/verify-otp(\?.*)?$/);
  await enterTotp(page, email);
  await expect(page).toHaveURL(/\/management\/events$/);
}
