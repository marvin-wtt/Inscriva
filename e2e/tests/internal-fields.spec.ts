import { test, expect } from '../support/fixtures';
import { signIn } from '../support/auth';

// Seeded in backend/database/seeders/e2e, with one table and Mia registered.
const EVENT_ID = '01JHP0CXJFR4MQS8SF1HQJCC01';

test.describe('internal fields', () => {
  test('should add a checkbox and tick it', async ({ page, isMobile }) => {
    await signIn(page, 'john@example.com');
    await page.goto(`/management/events/${EVENT_ID}/settings`);
    await page.getByTestId('settings-internal-fields').click();
    await page.getByTestId('internal-field-new').click();
    await page
      .getByTestId('internal-field-name')
      .locator('input')
      .first()
      .fill('Arrived');
    await page.getByTestId('internal-field-submit').click();
    await expect(page.getByTestId('internal-field-arrived')).toBeVisible();

    // In the details without any table showing it.
    await page.goto(`/management/events/${EVENT_ID}/participants`);
    const openDetails = async () => {
      const row = page.getByRole('row', { name: /Mia/ });
      if (isMobile) {
        await row.getByText('Mia').click();
        await page.getByTestId('registration-template-chip-overview').click();
      } else {
        await row.getByRole('button').last().click();
        await page.getByTestId('registration-details').click();
      }
    };
    await openDetails();
    const tick = page
      .getByTestId('registration-internal-fields')
      .getByTestId('internal-checkbox');
    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        response.url().includes('/registrations/'),
    );
    await tick.click();
    await saved;

    await page.reload();
    await openDetails();
    await expect(tick).toBeChecked();
  });
});
