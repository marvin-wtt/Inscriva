import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';

// Seeded in backend/prisma/seeders/e2e: one table whose contact name and
// phone columns read the same repeated question, and Mia with two contacts.
const CONTACTS_EVENT_ID = '01JHP0CXJFR4MQS8SF1HQJCC01';

async function login(page: Page) {
  await page.goto('/login');
  const loginForm = page.getByTestId('login-form');
  await loginForm.getByTestId('email').fill('john@example.com');
  await loginForm.getByTestId('password').fill('password');
  await loginForm.getByTestId('submit').click();
  await expect(page).toHaveURL(/\/management\/events$/);
}

const digits = async (locator: Locator) =>
  (await locator.innerText()).replace(/\D/g, '');

test.describe('registration details', () => {
  test('should show each emergency contact next to its number', async ({
    page,
    isMobile,
  }) => {
    await login(page);
    await page.goto(`/management/events/${CONTACTS_EVENT_ID}/participants`);

    const row = page.getByRole('row', { name: /Mia/ });
    if (isMobile) {
      // A row opens the details on the table it was tapped in.
      await row.getByText('Mia').click();
    } else {
      await row.getByRole('button').last().click();
      await page.getByTestId('registration-details').click();
      await page
        .getByTestId('registration-template-chips')
        .getByText('Emergency contacts')
        .click();
    }

    const values = page
      .getByTestId('registration-template-list')
      .getByTestId('registration-template-list-value');
    await expect(values).toHaveCount(4);
    await expect(values.nth(0)).toHaveText('Mother');
    expect(await digits(values.nth(1))).toBe('491701111111');
    await expect(values.nth(2)).toHaveText('Father');
    expect(await digits(values.nth(3))).toBe('491702222222');

    // The overview is a chip away.
    await page.getByTestId('registration-template-chip-overview').click();
    await expect(page.getByTestId('registration-template-card')).toBeHidden();
  });
});
