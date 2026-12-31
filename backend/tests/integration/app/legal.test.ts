import { describe, expect, it } from 'vitest';
import {
  OrganizationFactory,
  UserFactory,
} from '../../../database/factories/index.js';
import { request } from '../utils/request.js';
import prisma from '../utils/prisma.js';
import { generateAccessToken } from './utils/token.js';
import { resolve } from '#core/ioc/container';
import { LegalAgreementService } from '#app/legal/legal-agreement.service';

const BASE = '/api/v1/legal';

const tokenFor = async (role: 'ADMIN' | 'USER') =>
  generateAccessToken(await UserFactory.create({ role }));

const publish = async (type: string, content: object | null, status = 200) =>
  request()
    .post(`${BASE}/${type}`)
    .send({ content })
    .auth(await tokenFor('ADMIN'), { type: 'bearer' })
    .expect(status);

describe(BASE, () => {
  describe(`GET ${BASE}`, () => {
    it('should list only the current version of each published document', async () => {
      await publish('IMPRINT', { en: 'Imprint v1' });
      const latest = await publish('IMPRINT', { en: 'Imprint v2' });

      const { body } = await request().get(BASE).expect(200);

      expect(body.data).toHaveLength(1);
      expect(body.data[0]).toMatchObject({
        id: latest.body.data.id,
        type: 'IMPRINT',
        version: 2,
        content: { en: 'Imprint v2' },
      });
    });
  });

  describe(`POST ${BASE}/:type`, () => {
    it('should append a version, and reuse the current one for identical text', async () => {
      const content = { en: '# Terms' };

      const first = await publish('TERMS_OF_SERVICE', content);
      const same = await publish('TERMS_OF_SERVICE', content);
      const next = await publish('TERMS_OF_SERVICE', { en: '# Terms v2' });

      expect(same.body.data.id).toBe(first.body.data.id);
      expect(next.body.data.version).toBe(2);
    });

    it('should let an imprint be emptied but not an agreement', async () => {
      await publish('IMPRINT', { en: 'Imprint' });
      const emptied = await publish('IMPRINT', null);
      await publish('DATA_PROCESSING_AGREEMENT', null, 422);

      expect(emptied.body.data.content).toEqual({});
      expect(emptied.body.data.version).toBe(2);
    });

    it('should respond with `403` when a regular user publishes', async () => {
      await request()
        .post(`${BASE}/PRIVACY_POLICY`)
        .send({ content: { en: 'Policy' } })
        .auth(await tokenFor('USER'), { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `400` for an unknown type', async () => {
      await publish('NOT_A_TYPE', { en: 'x' }, 400);
    });
  });

  describe(`GET ${BASE}/:type/versions`, () => {
    it('should list every version to an administrator, newest first', async () => {
      await publish('PRIVACY_POLICY', { en: 'v1' });
      await publish('PRIVACY_POLICY', { en: 'v2' });

      const { body } = await request()
        .get(`${BASE}/PRIVACY_POLICY/versions`)
        .auth(await tokenFor('ADMIN'), { type: 'bearer' })
        .expect(200);
      expect(
        body.data.map(({ version }: { version: number }) => version),
      ).toEqual([2, 1]);
    });

    it('should not list versions to anyone else', async () => {
      await request().get(`${BASE}/PRIVACY_POLICY/versions`).expect(401);
      await request()
        .get(`${BASE}/PRIVACY_POLICY/versions`)
        .auth(await tokenFor('USER'), { type: 'bearer' })
        .expect(403);
    });
  });

  describe(`GET ${BASE}/:type/versions/:id`, () => {
    it('should serve an earlier version by its id, only under its own type', async () => {
      const first = await publish('PRIVACY_POLICY', { en: 'v1' });
      await publish('PRIVACY_POLICY', { en: 'v2' });
      const id = first.body.data.id as string;

      const { body } = await request()
        .get(`${BASE}/PRIVACY_POLICY/versions/${id}`)
        .expect(200);
      expect(body.data.content).toEqual({ en: 'v1' });

      await request()
        .get(`${BASE}/TERMS_OF_SERVICE/versions/${id}`)
        .expect(404);
    });

    it('should respond with `400` for a version number', async () => {
      await publish('PRIVACY_POLICY', { en: 'v1' });

      await request().get(`${BASE}/PRIVACY_POLICY/versions/1`).expect(400);
    });
  });

  describe(`GET ${BASE}/:type/versions/:id/pdf`, () => {
    it('should serve a version as a cacheable PDF, keyed by its language', async () => {
      const { body } = await publish('DATA_PROCESSING_AGREEMENT', {
        en: 'DPA',
        de: 'AVV',
      });
      const url = `${BASE}/DATA_PROCESSING_AGREEMENT/versions/${body.data.id}/pdf`;

      const response = await request()
        .get(url)
        .query({ locale: 'de-DE' })
        .expect(200)
        .expect('Content-Type', 'application/pdf')
        .expect('Content-Disposition', /data-processing-agreement-v1-de\.pdf/);
      expect(response.headers['cache-control']).toContain('immutable');

      await request()
        .get(url)
        .query({ locale: 'de' })
        .set('If-None-Match', response.headers.etag as string)
        .expect(304);
      await request()
        .get(url)
        .query({ locale: 'fr' })
        .set('If-None-Match', response.headers.etag as string)
        .expect(200);
    });

    it('should respond with `404` for an emptied version but serve older ones', async () => {
      const first = await publish('IMPRINT', { en: 'Imprint' });
      const emptied = await publish('IMPRINT', null);

      await request()
        .get(`${BASE}/IMPRINT/versions/${emptied.body.data.id}/pdf`)
        .query({ locale: 'en' })
        .expect(404);
      await request()
        .get(`${BASE}/IMPRINT/versions/${first.body.data.id}/pdf`)
        .query({ locale: 'en' })
        .expect(200);
    });

    it('should respond with `400` for a locale the app does not ship', async () => {
      const { body } = await publish('TERMS_OF_SERVICE', { en: 'Terms' });

      await request()
        .get(`${BASE}/TERMS_OF_SERVICE/versions/${body.data.id}/pdf`)
        .query({ locale: 'es' })
        .expect(400);
    });
  });

  describe('acceptance retention', () => {
    it('should purge only acceptances more than three years past deletion', async () => {
      const organization = await OrganizationFactory.create();
      const version = await prisma.legalDocumentVersion.create({
        data: {
          type: 'TERMS_OF_SERVICE',
          version: 1,
          content: { en: '# Terms' },
        },
      });
      const accept = (organizationDeletedAt: Date | null) =>
        prisma.legalAgreementAcceptance.create({
          data: {
            versionId: version.id,
            organizationId: organizationDeletedAt ? null : organization.id,
            organizationName: 'Org',
            userName: 'User',
            organizationDeletedAt,
          },
        });
      const expired = await accept(new Date('2027-05-31'));
      const recent = await accept(new Date('2027-06-02'));
      const live = await accept(null);

      await resolve(LegalAgreementService).purgeExpired(new Date('2030-06-01'));

      const remaining = await prisma.legalAgreementAcceptance.findMany();
      expect(remaining.map(({ id }) => id).sort()).toEqual(
        [recent.id, live.id].sort(),
      );
      expect(remaining.some(({ id }) => id === expired.id)).toBe(false);
    });
  });
});
