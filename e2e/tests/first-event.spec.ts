import { test, expect } from '../support/fixtures';
import { signIn } from '../support/auth';

// Seeded in `backend/database/seeders/e2e`, all with the password "password".
const NO_ORGANIZATION_USER = 'coordinator@example.com';
const ORGANIZATION_ADMIN = 'organization-admin@example.com';
const ORGANIZATION_ID = '01JHP0CXJFR4MQS8SF1HQJ8RGZ';

test.describe('first event', () => {
  test('founds an organization on the way to the event dialog', async ({
    page,
  }) => {
    await signIn(page, NO_ORGANIZATION_USER);

    await page.getByTestId('event-create').click();
    const required = page.getByTestId('event-organization-required');
    await expect(required).toContainText(NO_ORGANIZATION_USER);
    await required.getByTestId('event-organization-required-create').click();

    // Each step unmounts the one before, so match on the stepper itself.
    const dialog = page
      .getByRole('dialog')
      .filter({ has: page.getByTestId('organization-stepper') });
    await page.getByTestId('organization-name').fill('New Organization');
    await page
      .getByTestId('organization-contactEmail')
      .fill('new-org@example.com');
    await dialog.getByRole('button', { name: 'Continue' }).click();
    await page.getByTestId('organization-addressStreet').fill('Main Street 1');
    await page.getByTestId('organization-addressZipCode').fill('10115');
    await page.getByTestId('organization-addressCity').fill('Berlin');
    // The test id lands on the select's inner input on desktop and on the
    // field itself on phones, where it opens a full-screen picker.
    await page
      .getByTestId('organization-country')
      .locator('xpath=ancestor-or-self::label[1]')
      .click();
    await page.keyboard.type('Germany');
    await page.getByRole('option', { name: 'Germany', exact: true }).click();
    await dialog.getByRole('button', { name: 'Continue' }).click();
    for (const key of ['authority', 'terms', 'dpa']) {
      // The box itself: the label's centre can be the document's link.
      const checkbox = page.getByTestId(`organization-accept-${key}`);
      await checkbox.locator('.q-checkbox__inner').click();
      await expect(checkbox).toBeChecked();
    }
    await dialog.getByRole('button', { name: 'Create' }).click();

    await expect(page.getByTestId('event-organization')).toHaveValue(
      'New Organization',
    );
  });

  test('preselects the organization from its dashboard', async ({ page }) => {
    await signIn(page, ORGANIZATION_ADMIN);

    await page.goto(`/management/organizations/${ORGANIZATION_ID}`);
    await page.getByTestId('organization-create-event').click();

    await expect(page.getByTestId('event-organization')).toHaveValue(
      'Verified Organization',
    );
  });

  test('preselects the organization from its events page', async ({ page }) => {
    await signIn(page, ORGANIZATION_ADMIN);

    await page.goto(`/management/organizations/${ORGANIZATION_ID}/events`);
    await page.getByTestId('organization-events-create').click();

    await expect(page.getByTestId('event-organization')).toHaveValue(
      'Verified Organization',
    );
  });
});
