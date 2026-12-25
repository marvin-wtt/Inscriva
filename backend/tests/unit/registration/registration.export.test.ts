import { beforeAll, describe, expect, it } from 'vitest';
import { initI18n } from '#core/i18n/i18n.client';
import {
  buildRegistrationExport,
  type RegistrationExportData,
  type RegistrationExportEntry,
  registrationExportFileName,
} from '#app/registration/registration.export';
import type { FormAnswer } from '#app/registration/registration.form';
import type {
  AuditLog,
  File,
  MessageDelivery,
  Payment,
  PaymentRequest,
} from '#generated/prisma/client';

beforeAll(async () => {
  await initI18n();
});

const event = { id: '01EVENT0000000000000000000', name: { en: 'Summer camp' } };

function file(id: string, originalName: string): File {
  return {
    id,
    originalName,
    type: 'application/pdf',
    size: 10,
    field: 'passport',
    createdAt: new Date('2026-05-01T10:00:00Z'),
  } as File;
}

function exportData(
  overrides: Partial<RegistrationExportData['registration']> = {},
  history: AuditLog[] = [],
): RegistrationExportData {
  return {
    registration: {
      id: '01REG00000000000000000000A',
      eventId: event.id,
      locale: 'en-GB',
      status: 'ACCEPTED',
      firstName: 'Ada',
      lastName: 'Lovelace',
      dateOfBirth: new Date('2012-03-04T00:00:00Z'),
      data: { first_name: 'Ada' },
      customData: { note: 'vegetarian' },
      proofRecords: null,
      displayedProofRecords: null,
      currency: 'EUR',
      quotedAmount: 12550,
      amountDueOverride: null,
      paymentReference: 'K7MX-0042',
      createdAt: new Date('2026-05-01T09:00:00Z'),
      bed: null,
      files: [],
      payments: [],
      paymentRequests: [],
      deliveries: [],
      choreAssignmentMembers: [],
      organizationPrivacyNotice: null,
      eventPrivacyNotice: null,
      ...overrides,
    } as RegistrationExportData['registration'],
    history,
  };
}

const answer = (overrides: Partial<FormAnswer>): FormAnswer => ({
  path: 'q',
  label: 'Question',
  value: null,
  displayValue: null,
  isFile: false,
  isSensitive: false,
  ...overrides,
});

function json(entries: RegistrationExportEntry[]) {
  const entry = entries.find((e) => e.name === 'registration.json');
  if (!entry || !('content' in entry)) {
    throw new Error('registration.json missing');
  }
  return JSON.parse(entry.content) as Record<string, unknown> & {
    answers: { displayValue: unknown }[];
    payment: {
      quotedAmount: number;
      payments: { amount: number }[];
      requests: unknown[];
    };
    history: Record<string, unknown>[];
    customData: unknown;
  };
}

describe('buildRegistrationExport', () => {
  it('holds the README, the JSON and the answers as CSV', () => {
    const entries = buildRegistrationExport(event, exportData(), [
      answer({ label: 'Diet', value: 'veg', displayValue: 'Vegetarian' }),
    ]);

    expect(entries.map((e) => e.name)).toEqual([
      'README.txt',
      'registration.json',
      'answers.csv',
    ]);
    const csv = entries[2] as { content: string };
    expect(csv.content).toContain('Diet,Vegetarian');
    const readme = entries[0] as { content: string };
    expect(readme.content).toContain('Ada Lovelace');
    expect(readme.content).toContain('Summer camp');
  });

  it('includes the organizer’s custom fields and amounts in major units', () => {
    const data = json(
      buildRegistrationExport(
        event,
        exportData({
          payments: [{ amount: 5000, currency: 'EUR' } as Payment],
        }),
        [],
      ),
    );

    expect(data.customData).toEqual({ note: 'vegetarian' });
    expect(data.payment.quotedAmount).toBe(125.5);
    expect(data.payment.payments[0]?.amount).toBe(50);
  });

  it('includes the requests to pay and their reminders', () => {
    const requestedAt = new Date('2026-06-01T10:00:00Z');
    const request = (overrides: Partial<PaymentRequest>) =>
      ({
        requestedAt,
        dueOn: '2026-06-15',
        reminderCount: 0,
        remindedAt: null,
        ...overrides,
      }) as PaymentRequest;
    const data = json(
      buildRegistrationExport(
        event,
        exportData({
          paymentRequests: [
            request({ amount: 5000, reminderCount: 2 }),
            request({ amount: 3000 }),
            request({ amount: null }),
          ],
        }),
        [],
      ),
    );

    expect(data.payment.requests).toEqual([
      {
        requestedAt: requestedAt.toISOString(),
        dueOn: '2026-06-15',
        depositsInTotal: 50,
        reminderCount: 2,
        remindedAt: null,
      },
      expect.objectContaining({ depositsInTotal: 80 }),
      expect.objectContaining({ depositsInTotal: null }),
    ]);
  });

  it('puts uploads in files/ and names them in the file answers', () => {
    const entries = buildRegistrationExport(
      event,
      exportData({
        files: [
          file('01FILE0000000000000000000A', 'passport.pdf'),
          file('01FILE0000000000000000000B', 'passport.pdf'),
        ],
      }),
      [
        answer({
          isFile: true,
          value: ['01FILE0000000000000000000A', '01FILE0000000000000000000B'],
        }),
      ],
    );

    expect(entries.map((e) => e.name)).toEqual(
      expect.arrayContaining(['files/passport.pdf', 'files/passport (2).pdf']),
    );
    expect(json(entries).answers[0]?.displayValue).toEqual([
      'files/passport.pdf',
      'files/passport (2).pdf',
    ]);
  });

  it('puts the kept proof documents in proof/, apart from the uploads', () => {
    const entries = buildRegistrationExport(
      event,
      exportData({
        files: [
          file('01FILE0000000000000000000A', 'terms.pdf'),
          {
            ...file('01FILE0000000000000000000B', 'terms.pdf'),
            field: 'proof:toc',
          },
        ],
      }),
      [],
    );

    expect(entries.map((e) => e.name)).toEqual(
      expect.arrayContaining(['files/terms.pdf', 'proof/terms.pdf']),
    );
    expect(json(entries).files).toHaveLength(1);
    expect(json(entries).proofFiles).toEqual([
      expect.objectContaining({ file: 'proof/terms.pdf', slot: 'toc' }),
    ]);
  });

  it('writes each email as a page, escaping its subject', () => {
    const entries = buildRegistrationExport(
      event,
      exportData({
        deliveries: [
          {
            id: '01MAIL0000000000000000000A',
            createdAt: new Date('2026-05-02T08:00:00Z'),
            to: 'ada@example.com',
            cc: null,
            subject: 'Welcome <Ada>',
            body: '<p>Hello</p>',
          } as MessageDelivery,
        ],
      }),
      [],
    );

    const email = entries.find((e) => e.name.startsWith('emails/')) as {
      name: string;
      content: string;
    };
    expect(email.name).toBe('emails/2026-05-02 Welcome Ada.html');
    expect(email.content).toContain('<title>Welcome &lt;Ada&gt;</title>');
    expect(email.content).toContain('<p>Hello</p>');
  });

  it('leaves out who acted in the history', () => {
    const data = json(
      buildRegistrationExport(
        event,
        exportData({}, [
          {
            id: '01AUDIT000000000000000000A',
            action: 'updated',
            entityType: 'registration',
            entityId: '01REG00000000000000000000A',
            eventId: event.id,
            actorId: '01USER0000000000000000000A',
            details: { changedFields: ['data.diet'], subjectHint: 'Ada' },
            createdAt: new Date('2026-05-03T08:00:00Z'),
          },
        ]),
        [],
      ),
    );

    expect(data.history).toEqual([
      {
        at: '2026-05-03T08:00:00.000Z',
        action: 'updated',
        changedFields: ['data.diet'],
        values: {},
        reason: null,
      },
    ]);
  });
});

describe('registrationExportFileName', () => {
  it('names the person without a single space', () => {
    expect(
      registrationExportFileName({
        id: '01REG00000000000000000000A',
        firstName: 'Mary Jane',
        lastName: 'von Müller',
      }),
    ).toBe('registration-von-Müller-Mary-Jane-01REG00000000000000000000A.zip');
  });

  it('leaves out a missing name', () => {
    expect(
      registrationExportFileName({
        id: '01REG00000000000000000000A',
        firstName: null,
        lastName: null,
      }),
    ).toBe('registration-01REG00000000000000000000A.zip');
  });

  it('names the person and the id', () => {
    expect(
      registrationExportFileName({
        id: '01REG00000000000000000000A',
        firstName: 'Ada',
        lastName: 'Lovelace',
      }),
    ).toBe('registration-Lovelace-Ada-01REG00000000000000000000A.zip');
  });
});
