import { describe, expect, it } from 'vitest';
import {
  EventFactory,
  OrganizationFactory,
  PrivacyNoticeFactory,
  completePrivacyNoticeContent,
} from '../../../prisma/factories/index.js';
import type {
  PrivacyNoticeAddendum,
  PrivacyNoticeContent,
} from '@inscriva/common/privacy';
import prisma from '../utils/prisma.js';
import { up } from '../../../prisma/migrations/20261208130000_merge_privacy_categories/migration.js';

// Published before the merge: retired keys and bases the types no longer allow.
const legacyNotice = (content: object) =>
  completePrivacyNoticeContent(content as Partial<PrivacyNoticeContent>);
const legacyAddendum = (content: object) =>
  content as unknown as PrivacyNoticeAddendum;

describe('data migration: merge_privacy_categories', () => {
  const run = () => prisma.$transaction((tx) => up(tx));
  const versions = (scope: 'ORGANIZATION' | 'EVENT', scopeId: string) =>
    prisma.privacyNoticeVersion.findMany({
      where: { scope, scopeId },
      orderBy: { version: 'asc' },
    });

  it('merges the retired tags of a form, nested ones too', async () => {
    const event = await EventFactory.create({
      form: {
        pages: [
          {
            elements: [
              {
                type: 'paneldynamic',
                name: 'kids',
                templateElements: [
                  {
                    type: 'comment',
                    name: 'meds',
                    privacyCategory: 'medication',
                  },
                ],
              },
              {
                type: 'boolean',
                name: 'consent',
                privacyConsent: true,
                privacyConsentFor: ['health', 'medication', 'allergies'],
              },
              {
                type: 'text',
                name: 'phone',
                privacyCategory: 'emergency_contact',
              },
            ],
          },
        ],
      },
    });

    await run();

    const { form } = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(form).toEqual({
      pages: [
        {
          elements: [
            {
              type: 'paneldynamic',
              name: 'kids',
              templateElements: [
                { type: 'comment', name: 'meds', privacyCategory: 'health' },
              ],
            },
            {
              type: 'boolean',
              name: 'consent',
              privacyConsent: true,
              privacyConsentFor: ['health', 'allergies'],
            },
            {
              type: 'text',
              name: 'phone',
              privacyCategory: 'contact_persons',
            },
          ],
        },
      ],
    });
  });

  it('appends an organization version with merged entries and offered bases', async () => {
    const organization = await OrganizationFactory.create();
    const before = legacyNotice({
      purposes: [
        { key: 'registration_administration', legalBasis: 'consent' },
        { key: 'medical_care', legalBasis: 'consent' },
      ],
      dataCategories: [
        { key: 'identity' },
        { key: 'guardian_contact' },
        { key: 'medication', specialCategoryBasis: 'explicit_consent' },
        { key: 'emergency_contact', allEvents: true },
      ],
      retention: {
        months: 24,
        exceptions: [
          {
            scope: 'registration_administration',
            until: 'consent_withdrawn',
            months: 12,
          },
          { scope: 'registration_administration', until: 'consent_withdrawn' },
          { scope: 'medical_care', until: 'consent_withdrawn' },
        ],
      },
    });
    await prisma.privacyNoticeVersion.deleteMany({
      where: { scopeId: organization.id },
    });
    await PrivacyNoticeFactory.createPublished(organization.id, before);

    await run();

    const [first, second] = await versions('ORGANIZATION', organization.id);
    expect(first?.content).toEqual(before);
    expect(second?.version).toBe(2);
    expect(second?.content).toMatchObject({
      purposes: [
        { key: 'registration_administration', legalBasis: 'contract' },
        { key: 'medical_care', legalBasis: 'consent' },
      ],
      dataCategories: [
        { key: 'identity' },
        { key: 'contact_persons', allEvents: true },
        { key: 'health', specialCategoryBasis: 'explicit_consent' },
      ],
      retention: {
        exceptions: [
          { scope: 'registration_administration', until: 'period', months: 12 },
          { scope: 'medical_care', until: 'consent_withdrawn' },
        ],
      },
    });
  });

  it('leaves a notice without retired content alone', async () => {
    const organization = await OrganizationFactory.create();
    await prisma.privacyNoticeVersion.deleteMany({
      where: { scopeId: organization.id },
    });
    await PrivacyNoticeFactory.createPublished(organization.id);

    await run();

    expect(await versions('ORGANIZATION', organization.id)).toHaveLength(1);
  });

  it('excludes a merged key only where every declared source was excluded', async () => {
    const organization = await OrganizationFactory.create();
    await prisma.privacyNoticeVersion.deleteMany({
      where: { scopeId: organization.id },
    });
    await PrivacyNoticeFactory.createPublished(
      organization.id,
      legacyNotice({
        dataCategories: [
          { key: 'identity' },
          { key: 'guardian_contact' },
          { key: 'emergency_contact' },
          { key: 'medication', specialCategoryBasis: 'explicit_consent' },
        ],
      }),
    );
    const partly = await EventFactory.create({
      organization: { connect: { id: organization.id } },
    });
    const fully = await EventFactory.create({
      organization: { connect: { id: organization.id } },
    });
    await PrivacyNoticeFactory.createEventAddendum(
      partly.id,
      legacyAddendum({
        excluded: { dataCategories: ['guardian_contact', 'medication'] },
      }),
    );
    await PrivacyNoticeFactory.createEventAddendum(
      fully.id,
      legacyAddendum({
        excluded: {
          dataCategories: ['guardian_contact', 'emergency_contact'],
        },
      }),
    );

    await run();

    const [, partlyAfter] = await versions('EVENT', partly.id);
    const [, fullyAfter] = await versions('EVENT', fully.id);
    expect(partlyAfter?.content).toEqual({
      excluded: { dataCategories: ['health'] },
    });
    expect(fullyAfter?.content).toEqual({
      excluded: { dataCategories: ['contact_persons'] },
    });
  });
});
