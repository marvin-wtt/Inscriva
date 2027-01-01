import { test, expect } from '../support/fixtures';

// Seeded by backend/database/seeders/e2e/event.seeder.ts.
const CONSENT_FILE_EVENT = '01JHP0CXJFR4MQS8SF1HQJCF01';

test.describe('registration consent', () => {
  // The server compares the wording the browser showed with its own
  // rendering. A link to an event file ({_file.rules}) is written by the
  // browser's text processing, which only a real browser runs.
  test('should accept a consent whose wording links an event file', async ({
    page,
  }) => {
    await page.goto(`/events/${CONSENT_FILE_EVENT}/`);

    const registrationForm = page.getByTestId('registration-form');
    await registrationForm
      .locator('[data-name=first_name]')
      .locator('input')
      .fill('Tom');
    await registrationForm
      .locator('[data-name=consent_rules]')
      .locator('input[type=checkbox]')
      .check({ force: true });

    const createRegistrationResponse = page.waitForResponse(
      (resp) =>
        resp
          .url()
          .includes(`/api/v1/events/${CONSENT_FILE_EVENT}/registrations`) &&
        resp.request().method() === 'POST',
    );
    await registrationForm.locator('.sd-navigation__complete-btn').click();
    const response = await createRegistrationResponse;

    expect(response.status()).toBe(201);

    const { displayed } = response.request().postDataJSON() as {
      displayed: { formVersion?: string; proof?: Record<string, unknown> };
    };
    const { data } = (await response.json()) as {
      data: {
        status: string;
        proofRecords: Record<string, { title: string }>;
        displayedProofRecords: unknown;
      };
    };

    // Accepted, not held for review: the wording the browser showed matched
    // the server's, link included.
    expect(displayed.formVersion).toMatch(/^[0-9a-f]{64}$/);
    expect(displayed.proof).toHaveProperty('consent_rules');
    expect(data.status).toBe('ACCEPTED');
    expect(data.displayedProofRecords).toBeNull();
    expect(data.proofRecords.consent_rules.title).toContain(
      `](/api/v1/events/${CONSENT_FILE_EVENT}/files/slots/rules/`,
    );
  });
});
