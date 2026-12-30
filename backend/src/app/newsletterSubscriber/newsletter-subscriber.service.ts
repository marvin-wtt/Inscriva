import { optionalFilters, or } from '@prisma/orm-postgres/orm-client';
import { found } from '#core/database/found';
import {
  INSERT_BATCHES_TIMEOUT_MS,
  insertBatches,
} from '#core/database/batches';
import { models, ormTransaction } from '#core/database/orm.client';
import { injectable } from 'inversify';
import crypto from 'crypto';
import {
  NEWSLETTER_CONFIRMATION_RESEND_COOLDOWN_MS,
  type NewsletterSubscriberImportResult,
} from '@inscriva/common/entities';
import type { NewsletterSubscriber } from '#generated/prisma/client';
import { uniqueLowerCase } from '#utils/string';

/** How long a confirmation link stays valid; pending entries are then deleted. */
const CONFIRMATION_VALID_DAYS = 30;

function generateToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

function confirmationExpiry(): Date {
  return new Date(Date.now() - CONFIRMATION_VALID_DAYS * 24 * 60 * 60 * 1000);
}

/** The columns are VARCHAR(255), and one longer value would fail the whole import. */
const MAX_COLUMN_LENGTH = 255;

@injectable()
export class NewsletterSubscriberService {
  async getSubscriberById(newsletterId: string, id: string) {
    return models().NewsletterSubscriber.where({ id, newsletterId }).first();
  }

  async getSubscriberByToken(token: string) {
    return models()
      .NewsletterSubscriber.where({ unsubscribeToken: token })
      .first();
  }

  async getSubscriberByEmail(newsletterId: string, email: string) {
    return models().NewsletterSubscriber.where({ newsletterId, email }).first();
  }

  async getSubscribers(newsletterId: string) {
    return models()
      .NewsletterSubscriber.where({ newsletterId })
      .orderBy((subscriber) => subscriber.subscribedAt.desc())
      .all();
  }

  async getConfirmedSubscribers(newsletterId: string) {
    return models()
      .NewsletterSubscriber.where({ newsletterId })
      .where((subscriber) => subscriber.confirmedAt.isNotNull())
      .orderBy((subscriber) => subscriber.subscribedAt.desc())
      .all();
  }

  /** A still valid confirmation link; confirmed subscribers keep theirs. */
  async getSubscriberByConfirmationToken(token: string) {
    return models()
      .NewsletterSubscriber.where({ confirmationToken: token })
      .where((subscriber) =>
        or(
          subscriber.confirmedAt.isNotNull(),
          subscriber.confirmationSentAt.gte(confirmationExpiry()),
        ),
      )
      .include('newsletter', (newsletter) => newsletter.include('organization'))
      .first();
  }

  async createPendingSubscriber(
    newsletterId: string,
    data: {
      email: string;
      name?: string | null;
      locale?: string | null;
      consentedAt?: Date;
    },
  ) {
    return models().NewsletterSubscriber.create({
      newsletterId,
      email: data.email,
      name: data.name ?? null,
      locale: data.locale ?? null,
      consentedAt: data.consentedAt ?? new Date(),
      unsubscribeToken: generateToken(),
      confirmationToken: generateToken(),
      confirmationSentAt: new Date(),
    });
  }

  /**
   * Adds every consenting registration of the event as a pending subscriber
   * and returns the new rows, so only they are sent a confirmation.
   */
  async importSubscribersFromEvent(
    newsletterId: string,
    eventId: string,
    group: string | null | undefined,
  ): Promise<
    NewsletterSubscriberImportResult & { created: NewsletterSubscriber[] }
  > {
    // Only a consent the form recorded is a basis for sending (Art. 6(1)(a)).
    const registrations = await models()
      .Registration.where({ eventId, newsletterConsent: true })
      // The registrations' group, not where people live.
      .with(optionalFilters({ group }))
      .select('emails', 'firstName', 'lastName', 'locale', 'createdAt')
      // The earliest registration's consent wins for a shared address.
      .orderBy((registration) => registration.createdAt.asc())
      .all();

    const seen = new Set<string>();
    const now = new Date();
    const candidates: {
      newsletterId: string;
      email: string;
      name: string | null;
      locale: string;
      consentedAt: Date;
      unsubscribeToken: string;
      confirmationToken: string;
      confirmationSentAt: Date;
    }[] = [];

    for (const registration of registrations) {
      const emails = registration.emails;
      if (!emails || emails.length === 0) {
        continue;
      }

      // Registrations hold names and addresses of any length.
      const name =
        Array.from(
          [registration.firstName, registration.lastName]
            .filter(Boolean)
            .join(' '),
        )
          .slice(0, MAX_COLUMN_LENGTH)
          .join('') || null;

      // Registrations keep addresses as typed; subscribers are matched by
      // the normalized one.
      for (const email of uniqueLowerCase(emails)) {
        if (!email || email.length > MAX_COLUMN_LENGTH || seen.has(email)) {
          continue;
        }
        seen.add(email);
        candidates.push({
          newsletterId,
          email,
          name,
          locale: registration.locale,
          consentedAt: registration.createdAt,
          unsubscribeToken: generateToken(),
          confirmationToken: generateToken(),
          confirmationSentAt: now,
        });
      }
    }

    const created = await ormTransaction(
      async () => {
        const subscribers: NewsletterSubscriber[] = [];
        for (const batch of insertBatches(candidates)) {
          subscribers.push(
            ...(await models().NewsletterSubscriber.createAll(batch, {
              onConflict: 'skip',
            })),
          );
        }
        return subscribers;
      },
      { timeout: INSERT_BATCHES_TIMEOUT_MS },
    );

    return {
      added: created.length,
      skipped: candidates.length - created.length,
      created,
    };
  }

  /** Whether the cooldown since the last confirmation mail has passed. */
  canResendConfirmation(subscriber: NewsletterSubscriber): boolean {
    if (!subscriber.confirmationSentAt) {
      return true;
    }

    return (
      Date.now() - subscriber.confirmationSentAt.getTime() >=
      NEWSLETTER_CONFIRMATION_RESEND_COOLDOWN_MS
    );
  }

  /** Issues a new link, so a mail sent earlier no longer confirms. */
  async renewConfirmation(id: string) {
    return found(
      await models().NewsletterSubscriber.where({ id }).updateFirst({
        confirmationToken: generateToken(),
        confirmationSentAt: new Date(),
      }),
    );
  }

  async confirm(id: string) {
    return found(
      await models()
        .NewsletterSubscriber.where({ id })
        .updateFirst({ confirmedAt: new Date() }),
    );
  }

  async deleteExpiredPendingSubscribers(): Promise<number> {
    return models()
      .NewsletterSubscriber.where({ confirmedAt: null })
      .where((subscriber) =>
        subscriber.confirmationSentAt.lt(confirmationExpiry()),
      )
      .deleteAndCount();
  }

  async removeSubscriber(id: string) {
    return found(
      await models().NewsletterSubscriber.where({ id }).deleteFirst(),
    );
  }

  async unsubscribeByToken(token: string) {
    return found(
      await models()
        .NewsletterSubscriber.where({ unsubscribeToken: token })
        .deleteFirst(),
    );
  }
}
