import i18n from '#core/i18n/i18n.client';
import type { TFunction } from 'i18next';
import { toCsv, type CellValue } from '#utils/spreadsheet';
import { zipPathSegment } from '#utils/zip';
import { fromMinorUnits, translate } from '@inscriva/common/utils';
import type { EventWithFreePlaces } from '#app/event/event.types';
import type { FormAnswer } from '#app/registration/registration.form';
import { PROOF_FILE_FIELD_PREFIX } from '#app/registration/registration.helper';
import type {
  AuditLog,
  Bed,
  Chore,
  ChoreAssignment,
  ChoreAssignmentMember,
  File,
  MessageDelivery,
  Payment,
  PaymentRequest,
  PrivacyNoticeVersion,
  Room,
  LegalDocumentVersion,
} from '#generated/prisma/client';
import type { Registration } from '#app/registration/registration.types';

export interface RegistrationExportData {
  registration: Registration & {
    bed: (Bed & { room: Room }) | null;
    files: File[];
    payments: Payment[];
    paymentRequests: PaymentRequest[];
    deliveries: MessageDelivery[];
    choreAssignmentMembers: (ChoreAssignmentMember & {
      choreAssignment: Omit<ChoreAssignment, 'date'> & {
        date: string;
        chore: Chore;
      };
    })[];
    organizationPrivacyNotice: PrivacyNoticeVersion | null;
    eventPrivacyNotice: PrivacyNoticeVersion | null;
    platformPrivacyPolicy: LegalDocumentVersion | null;
  };
  /** Oldest first. */
  history: AuditLog[];
}

/** One entry of the archive; `file` entries are streamed from storage. */
export type RegistrationExportEntry =
  { name: string; content: string } | { name: string; file: File };

/**
 * Everything stored about one registration as archive entries, for an access
 * or portability request (Art. 15, 20): `registration.json` to be read by
 * machines, `answers.csv` and the emails to be read by people, the uploads as
 * they were uploaded and a README in the registration's own language.
 */
export function buildRegistrationExport(
  event: Pick<EventWithFreePlaces, 'id' | 'name'>,
  data: RegistrationExportData,
  answers: FormAnswer[],
  exportedAt = new Date(),
): RegistrationExportEntry[] {
  const { registration, history } = data;
  const locale = registration.locale;
  const t = i18n.getFixedT(locale, 'registration', 'export');
  const eventName = translate(event.name, locale) ?? '';

  const names = uniqueNames();
  const inFolder = (folder: string) => (file: File) => ({
    file,
    name: names(
      folder,
      zipPathSegment(file.originalName, file.id),
      extensionOf(file.originalName),
    ),
  });
  const isProof = (file: File) =>
    file.field?.startsWith(PROOF_FILE_FIELD_PREFIX) ?? false;
  const files = registration.files
    .filter((file) => !isProof(file))
    .map(inFolder('files'));
  // The documents the proof texts linked to, as shown.
  const proofFiles = registration.files.filter(isProof).map(inFolder('proof'));
  const fileNames = new Map(files.map(({ file, name }) => [file.id, name]));
  const emails = registration.deliveries.map((delivery) => ({
    delivery,
    name: names(
      'emails',
      zipPathSegment(
        `${isoDate(delivery.createdAt)} ${delivery.subject}`,
        delivery.id,
      ),
      '.html',
    ),
  }));

  // A file answer holds upload ids; the reader gets the file in the archive.
  const readable = answers.map((answer) => ({
    path: answer.path,
    label: answer.label,
    value: answer.value,
    displayValue: answer.isFile
      ? asList(answer.value).map((id) => fileNames.get(String(id)) ?? id)
      : answer.displayValue,
  }));

  const money = (minor: number | null) =>
    minor === null || !registration.currency
      ? null
      : fromMinorUnits(minor, registration.currency);

  const json = {
    exportedAt: exportedAt.toISOString(),
    event: { id: event.id, name: eventName },
    registration: {
      id: registration.id,
      status: registration.status,
      locale: registration.locale,
      group: registration.group,
      firstName: registration.firstName,
      lastName: registration.lastName,
      gender: registration.gender,
      dateOfBirth: registration.dateOfBirth,
      role: registration.role,
      emails: registration.emails,
      phoneNumbers: registration.phoneNumbers,
      address: {
        street: registration.street,
        zipCode: registration.zipCode,
        city: registration.city,
        country: registration.country,
      },
      newsletterConsent: registration.newsletterConsent,
      createdAt: registration.createdAt,
      updatedAt: registration.updatedAt,
    },
    answers: readable,
    // As stored, for a machine to read back.
    rawAnswers: registration.data,
    // Fields the organizer keeps about the registration.
    customData: registration.customData,
    proof: registration.proofRecords,
    proofFiles: proofFiles.map(({ file, name }) => ({
      file: name,
      slot: file.field?.slice(PROOF_FILE_FIELD_PREFIX.length),
      originalName: file.originalName,
      type: file.type,
      size: file.size,
    })),
    // Where the browser showed other wording: what it sent.
    proofAsShownByBrowser: registration.displayedProofRecords,
    consents: {
      privacyNotices: {
        organization: notice(registration.organizationPrivacyNotice),
        event: notice(registration.eventPrivacyNotice),
        platform: notice(registration.platformPrivacyPolicy),
      },
    },
    payment: {
      reference: registration.paymentReference,
      currency: registration.currency,
      quotedAmount: money(registration.quotedAmount),
      amountDueOverride: money(registration.amountDueOverride),
      amountDueNote: registration.amountDueNote,
      amountDueAdjustedAt: registration.amountDueAdjustedAt,
      payments: registration.payments.map((payment) => ({
        paidOn: payment.paidOn,
        amount: fromMinorUnits(payment.amount, payment.currency),
        currency: payment.currency,
        method: payment.method,
        status: payment.status,
        source: payment.source,
        payerName: payment.payerName,
        note: payment.note,
        createdAt: payment.createdAt,
      })),
      requests: registration.paymentRequests.map((request, index, all) => ({
        requestedAt: request.requestedAt,
        dueOn: request.dueOn,
        // What was asked to be paid in total by then, earlier deposits
        // included; null asked for everything that was open.
        depositsInTotal:
          request.amount === null
            ? null
            : money(
                all
                  .slice(0, index + 1)
                  .reduce((sum, { amount }) => sum + (amount ?? 0), 0),
              ),
        reminderCount: request.reminderCount,
        remindedAt: request.remindedAt,
      })),
    },
    room: registration.bed
      ? { name: translate(registration.bed.room.name, locale) }
      : null,
    chores: registration.choreAssignmentMembers.map(
      ({ choreAssignment, role, missed }) => ({
        chore: translate(choreAssignment.chore.name, locale),
        date: choreAssignment.date,
        status: choreAssignment.status,
        role,
        missed,
      }),
    ),
    files: files.map(({ file, name }) => ({
      file: name,
      originalName: file.originalName,
      type: file.type,
      size: file.size,
      field: file.field,
      createdAt: file.createdAt,
    })),
    emails: emails.map(({ delivery, name }) => ({
      file: name,
      sentAt: delivery.createdAt,
      to: delivery.to,
      cc: delivery.cc,
      replyTo: delivery.replyTo,
      subject: delivery.subject,
      bouncedAt: delivery.bouncedAt,
      bounceReason: delivery.bounceReason,
    })),
    // Who acted is left out: staff names are other people's data (Art. 15(4)).
    history: history.map((entry) => ({
      at: entry.createdAt,
      action: entry.action,
      changedFields: entry.details?.changedFields ?? [],
      values: entry.details?.values ?? {},
      reason: entry.details?.reason ?? null,
    })),
  };

  return [
    {
      name: 'README.txt',
      content: readme(t, {
        eventName,
        name: [registration.firstName, registration.lastName]
          .filter(Boolean)
          .join(' '),
        exportedAt: exportedAt.toISOString(),
        hasProofFiles: proofFiles.length > 0,
      }),
    },
    { name: 'registration.json', content: JSON.stringify(json, null, 2) },
    {
      name: 'answers.csv',
      content: toCsv({
        name: 'answers',
        columns: [
          { header: t('column.question') },
          { header: t('column.answer') },
        ],
        rows: readable.map((answer) => [
          answer.label,
          cellOf(answer.displayValue),
        ]),
      }),
    },
    ...[...files, ...proofFiles].map(({ file, name }) => ({ name, file })),
    ...emails.map(({ delivery, name }) => ({
      name,
      content: emailDocument(delivery),
    })),
  ];
}

/**
 * `registration-Lovelace-Ada-<id>.zip`: no spaces, safe on every OS. The id
 * keeps two people of the same name apart.
 */
export function registrationExportFileName(
  registration: Pick<Registration, 'id' | 'firstName' | 'lastName'>,
): string {
  const parts = [
    'registration',
    registration.lastName,
    registration.firstName,
    registration.id,
  ]
    .map((part) => zipPathSegment(part ?? '', '').replace(/[\s.]+/g, '-'))
    .filter(Boolean);

  return `${parts.join('-').replace(/-{2,}/g, '-')}.zip`;
}

function readme(
  t: TFunction<'registration', 'export'>,
  values: {
    eventName: string;
    name: string;
    exportedAt: string;
    hasProofFiles: boolean;
  },
): string {
  return [
    t('readme.title', values),
    '',
    t('readme.intro', values),
    '',
    `registration.json — ${t('readme.json')}`,
    `answers.csv — ${t('readme.csv')}`,
    `files/ — ${t('readme.files')}`,
    ...(values.hasProofFiles ? [`proof/ — ${t('readme.proof')}`] : []),
    `emails/ — ${t('readme.emails')}`,
    '',
    t('readme.contact'),
    '',
  ].join('\r\n');
}

function notice(version: PrivacyNoticeVersion | LegalDocumentVersion | null) {
  return version
    ? {
        version: version.version,
        publishedAt: version.publishedAt,
        content: version.content as unknown,
      }
    : null;
}

/** A sent email as a page of its own; the body was sanitized when sent. */
function emailDocument(delivery: MessageDelivery): string {
  const header = [
    ['Date', delivery.createdAt.toISOString()],
    ['To', delivery.to],
    ['Cc', delivery.cc],
    ['Subject', delivery.subject],
  ]
    .filter((row): row is [string, string] => !!row[1])
    .map(([label, value]) => `<b>${label}:</b> ${escapeHtml(value)}<br>`)
    .join('\n');

  return [
    '<!doctype html>',
    '<html><head><meta charset="utf-8">',
    `<title>${escapeHtml(delivery.subject)}</title></head><body>`,
    `<p>${header}</p><hr>`,
    delivery.body,
    '</body></html>',
  ].join('\n');
}

/** Paths unique within the archive: a repeat gets ` (2)`, ` (3)`, … */
function uniqueNames() {
  const taken = new Set<string>();

  return (folder: string, name: string, extension: string) => {
    const stem =
      extension && name.toLowerCase().endsWith(extension.toLowerCase())
        ? name.slice(0, -extension.length)
        : name;
    let candidate = `${folder}/${stem}${extension}`;
    for (let n = 2; taken.has(candidate.toLowerCase()); n++) {
      candidate = `${folder}/${stem} (${String(n)})${extension}`;
    }
    taken.add(candidate.toLowerCase());

    return candidate;
  };
}

function extensionOf(name: string): string {
  const match = /\.[A-Za-z0-9]{1,8}$/.exec(name);
  return match ? match[0] : '';
}

function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : value == null ? [] : [value];
}

function cellOf(value: unknown): CellValue {
  if (value == null) {
    return null;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return value;
  }
  if (typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value) && value.every((item) => typeof item !== 'object')) {
    return value.join(', ');
  }
  return JSON.stringify(value);
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
