import { NewsletterFactory } from '../../factories';
import { E2E_ORGANIZATION_ID } from './organization.seeder.js';

/** Fixed ids; Crockford base32 only (no `I`, `L`, `O`, `U`). */
export const E2E_NEWSLETTER_ID = '01JHP0CXJFR4MQS8SF1HQJNWS1';

const JOHN_DOE_ID = '01H4BK7J4WV75DZNAQBHMM99MA';

export async function seedE2eNewsletters(): Promise<void> {
  // Public sign-up starts off, as for every new newsletter.
  await NewsletterFactory.create({
    id: E2E_NEWSLETTER_ID,
    name: 'Summer News',
    description: 'What happens next summer',
    replyTo: null,
    publicSignup: false,
    organization: { connect: { id: E2E_ORGANIZATION_ID } },
    managers: { create: { userId: JOHN_DOE_ID, role: 'OWNER' } },
  });
}
