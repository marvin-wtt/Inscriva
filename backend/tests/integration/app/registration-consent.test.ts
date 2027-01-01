import { describe, expect, it } from 'vitest';
import {
  EventFactory,
  OrganizationFactory,
  UserFactory,
  completePrivacyNoticeContent,
} from '../../../database/factories/index.js';
import { createForm } from './utils/form.js';
import { generateAccessToken } from './utils/token.js';
import { request } from '../utils/request.js';
import { models } from '#core/database/orm.client';
import { eventListed } from './fixtures/registration.fixtures.js';
import { proofWordings } from '@inscriva/common/domain/registration';
import { type ProofRecords } from '@inscriva/common/entities';

const firstName = { type: 'text', name: 'first_name', isRequired: true };
const allergies = {
  type: 'comment',
  name: 'allergies',
  privacyCategory: 'allergies',
};
const consent = {
  type: 'boolean',
  name: 'consent_health',
  title: 'I agree that the allergies of {first_name} are processed.',
  description: 'Voluntary, can be withdrawn at any time.',
  privacyConsent: true,
  privacyConsentFor: ['allergies'],
};

const healthNotice = completePrivacyNoticeContent({
  dataCategories: [
    { key: 'identity' },
    { key: 'allergies', specialCategoryBasis: 'explicit_consent' },
  ],
});

const eventWith = async (
  elements: object[],
  data: { createdAt?: Date } = {},
) => {
  const organization = await OrganizationFactory.create(
    { verificationStatus: 'VERIFIED' },
    { privacyNotice: healthNotice },
  );

  return EventFactory.create({
    ...eventListed,
    // The factory picks a past date; only events created now are enforced.
    createdAt: new Date(),
    ...data,
    form: createForm(elements),
    organizationId: organization.id,
  });
};

const register = (eventId: string, body: object) =>
  request().post(`/api/v1/events/${eventId}/registrations`).send(body);

describe('registration consent', () => {
  describe('registration gate', () => {
    it('should refuse registrations while a tagged category has no consent question', async () => {
      const event = await eventWith([firstName, allergies]);

      // A guest gets the reason, not a 401.
      const { status } = await register(event.id, {
        data: { first_name: 'Jane' },
      });

      expect(status).toBe(409);
    });

    it('should refuse registrations while a tagged category is undeclared', async () => {
      const event = await eventWith([
        firstName,
        { type: 'comment', name: 'meds', privacyCategory: 'health' },
        { ...consent, privacyConsentFor: ['health'] },
      ]);

      // A guest gets the reason, not a 401.
      const { status } = await register(event.id, {
        data: { first_name: 'Jane' },
      });

      expect(status).toBe(409);
    });

    it('should refuse managers too: entering the data does not cover it', async () => {
      const event = await eventWith([firstName, allergies]);
      const user = await UserFactory.create();
      await models().EventManager.create({
        eventId: event.id,
        userId: user.id,
        role: 'DIRECTOR',
      });

      await register(event.id, { data: { first_name: 'Jane' } })
        .auth(await generateAccessToken(user), { type: 'bearer' })
        .expect(409);
    });
  });

  describe('submission', () => {
    it('should refuse sensitive answers without consent', async () => {
      const event = await eventWith([firstName, consent, allergies]);

      const { body } = await register(event.id, {
        data: { first_name: 'Jane', allergies: 'Nuts' },
      }).expect(422);

      expect(body).toHaveProperty('errorCode', 'REGISTRATION_CONSENT_MISSING');
    });

    it('should store the consent wording and answer as shown', async () => {
      const event = await eventWith([firstName, consent, allergies]);

      const { body } = await register(event.id, {
        data: { first_name: 'Jane', consent_health: true, allergies: 'Nuts' },
      }).expect(201);

      const expected = {
        consent_health: {
          context: [],
          title: 'I agree that the allergies of Jane are processed.',
          description: 'Voluntary, can be withdrawn at any time.',
          answer: [{ value: 'Yes' }],
        },
      };
      expect(body.data.proofRecords).toStrictEqual(expected);

      const stored = await models()
        .Registration.where({ id: body.data.id })
        .firstOrThrow();
      expect(stored.proofRecords).toStrictEqual(expected);
    });

    it('should keep a consent not given too', async () => {
      const event = await eventWith([firstName, consent, allergies]);

      const { body } = await register(event.id, {
        data: { first_name: 'Jane' },
      }).expect(201);

      expect(body.data.proofRecords.consent_health.answer).toStrictEqual([]);
    });

    it('should accept the wording the form showed, whatever the answer', async () => {
      const event = await eventWith([firstName, consent, allergies]);
      const { body: first } = await register(event.id, {
        data: { first_name: 'Jane', consent_health: true },
      }).expect(201);

      const { body } = await register(event.id, {
        data: { first_name: 'Jane', consent_health: false },
        displayed: {
          proof: proofWordings(first.data.proofRecords as ProofRecords),
        },
      }).expect(201);

      expect(body.data.status).toBe('ACCEPTED');
      expect(body.data.displayedProofRecords).toBeNull();
    });

    it('should hold other wording for review, keeping what the browser showed', async () => {
      const event = await eventWith([firstName, consent, allergies]);
      const shown = { consent_health: { context: [], title: 'Other text' } };

      const { body } = await register(event.id, {
        data: { first_name: 'Jane', consent_health: true },
        displayed: { proof: shown },
      }).expect(201);

      expect(body.data.status).toBe('PENDING');
      expect(body.data.displayedProofRecords).toStrictEqual(shown);
    });
  });

  describe('consent linking a file', () => {
    // A link to an event file (`{_file.<slot>}`) is written by the same
    // resolver in the browser, so the wording shown matches the server's.
    const rulesConsent = {
      type: 'boolean',
      name: 'consent_rules',
      title: 'I accept the [rules]({_file.rules}).',
      privacyConsent: true,
    };

    it('should store the slot link as the wording shows it', async () => {
      const event = await eventWith([firstName, rulesConsent]);

      const { body } = await register(event.id, {
        data: { first_name: 'Jane', consent_rules: true },
        locale: 'en-US',
      }).expect(201);

      const records = body.data.proofRecords as ProofRecords;
      expect(records.consent_rules.title).toContain(
        `](/api/v1/events/${event.id}/files/slots/rules/?locale=en-US`,
      );

      // What a browser displaying the same link sends is accepted.
      await register(event.id, {
        data: { first_name: 'Ada', consent_rules: true },
        locale: 'en-US',
        displayed: { proof: proofWordings(records) },
      }).expect(201);
    });

    it('should hold a link the server does not write for review', async () => {
      const event = await eventWith([firstName, rulesConsent]);

      const { body } = await register(event.id, {
        data: { first_name: 'Jane', consent_rules: true },
        locale: 'en-US',
        displayed: {
          proof: {
            consent_rules: {
              context: [],
              title: 'I accept the [rules]({_file.rules}).',
            },
          },
        },
      }).expect(201);

      expect(body.data.status).toBe('PENDING');
    });
  });

  describe('manager edits', () => {
    // Managers record what may rest on consent given outside the form (say,
    // allergies a parent phoned in); that is the organizer's responsibility.
    it('should let a manager record a sensitive answer without the form consent', async () => {
      const event = await eventWith([firstName, consent, allergies]);
      const { body } = await register(event.id, {
        data: { first_name: 'Jane' },
      }).expect(201);

      const user = await UserFactory.create();
      await models().EventManager.create({
        eventId: event.id,
        userId: user.id,
        role: 'DIRECTOR',
      });

      await request()
        .patch(`/api/v1/events/${event.id}/registrations/${body.data.id}`)
        .send({ data: { first_name: 'Jane', allergies: 'Nuts' } })
        .auth(await generateAccessToken(user), { type: 'bearer' })
        .expect(200);
    });

    it('should not copy the wording of a consent recorded later', async () => {
      const event = await eventWith([firstName, consent, allergies]);
      const { body } = await register(event.id, {
        data: { first_name: 'Jane' },
      }).expect(201);

      const user = await UserFactory.create();
      await models().EventManager.create({
        eventId: event.id,
        userId: user.id,
        role: 'DIRECTOR',
      });

      const response = await request()
        .patch(`/api/v1/events/${event.id}/registrations/${body.data.id}`)
        .send({
          data: { first_name: 'Jane', consent_health: true, allergies: 'Nuts' },
        })
        .auth(await generateAccessToken(user), { type: 'bearer' })
        .expect(200);

      expect(response.body.data.proofRecords).toStrictEqual(
        body.data.proofRecords,
      );
    });
  });
});
