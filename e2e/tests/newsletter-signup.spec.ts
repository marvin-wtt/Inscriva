import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { waitForMessageBySentTo } from '../support/maildev';

// Seeded by `backend/prisma/seeders/e2e/newsletter.seeder.ts`.
const newsletterId = '01JHP0CXJFR4MQS8SF1HQJNWS1';
const signupPath = `/newsletters/${newsletterId}/signup`;

const COPY_LINK = 'Copy sign-up link';
const EDIT = 'Edit newsletter';

// Quasar's `xs` breakpoint, below which the header's actions sit in a menu.
const isPhone = (page: Page) => page.viewportSize()!.width < 600;

/**
 * Where the header's actions are: the buttons on wider screens, the menu's
 * bottom sheet on phones, which this opens.
 */
async function openHeaderActions(page: Page) {
  if (!isPhone(page)) {
    return page.locator('.page-header');
  }

  await page.getByTestId('newsletter-actions').click();
  return page.locator('.md3-bottom-sheet');
}

async function closeHeaderActions(page: Page) {
  if (isPhone(page)) {
    await page.keyboard.press('Escape');
    await expect(page.locator('.md3-bottom-sheet')).toBeHidden();
  }
}

test.describe('newsletter public sign-up', () => {
  test('should let a manager open the page and a visitor subscribe through it', async ({
    page,
  }) => {
    // Off by default: the link leads nowhere.
    await page.goto(signupPath);
    await expect(
      page.getByTestId('newsletter-signup-unavailable'),
    ).toBeVisible();

    await page.goto('/login');
    const loginForm = page.getByTestId('login-form');
    await loginForm.getByTestId('email').fill('john@example.com');
    await loginForm.getByTestId('password').fill('password');
    await loginForm.getByTestId('submit').click();
    await expect(page).toHaveURL(/\/management\/events$/);

    await page.goto(`/management/newsletters/${newsletterId}`);

    // Off: only editing is on offer.
    let actions = await openHeaderActions(page);
    await expect(actions.getByText(EDIT, { exact: true })).toBeVisible();
    await expect(actions.getByText(COPY_LINK, { exact: true })).toBeHidden();
    await actions.getByText(EDIT, { exact: true }).click();

    await page.getByTestId('newsletter-public-signup').click();
    const updateResponse = page.waitForResponse(
      (resp) =>
        new URL(resp.url()).pathname.replace(/\/$/, '') ===
          `/api/v1/newsletters/${newsletterId}` &&
        resp.request().method() === 'PATCH',
    );
    await page.getByTestId('save').click();
    expect((await updateResponse).status()).toBe(200);

    actions = await openHeaderActions(page);
    await expect(actions.getByText(COPY_LINK, { exact: true })).toBeVisible();
    await closeHeaderActions(page);

    // A visitor follows the shared link.
    await page.goto(signupPath);
    const form = page.getByTestId('newsletter-signup-form');
    await expect(form).toContainText('Summer News');
    await form.getByTestId('email').fill('reader@example.com');
    await form.getByTestId('name').fill('Robin Reader');
    await form.getByTestId('consent').click();
    await form.getByTestId('submit').click();

    await expect(page.getByTestId('newsletter-signup-sent')).toContainText(
      'reader@example.com',
    );

    // Double opt-in: only the link in the mail subscribes.
    const email = await waitForMessageBySentTo('reader@example.com');
    const confirmPath = email.html.match(
      /\/newsletters\/confirm\/[0-9a-f]{64}/,
    );
    expect(confirmPath).not.toBeNull();

    await page.goto(confirmPath![0]);
    await page.getByTestId('newsletter-confirm').click();
    await expect(page.getByText('Subscription confirmed')).toBeVisible();
  });
});
