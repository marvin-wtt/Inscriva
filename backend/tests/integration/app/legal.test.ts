import { describe, expect, it } from 'vitest';
import {
  OrganizationFactory,
  UserFactory,
} from '../../../prisma/factories/index.js';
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
    it('should list every version, newest first, and serve each', async () => {
      await publish('PRIVACY_POLICY', { en: 'v1' });
      await publish('PRIVACY_POLICY', { en: 'v2' });

      const { body } = await request()
        .get(`${BASE}/PRIVACY_POLICY/versions`)
        .expect(200);
      expect(
        body.data.map(({ version }: { version: number }) => version),
      ).toEqual([2, 1]);

      const { body: first } = await request()
        .get(`${BASE}/PRIVACY_POLICY/versions/1`)
        .expect(200);
      expect(first.data.content).toEqual({ en: 'v1' });

      await request().get(`${BASE}/PRIVACY_POLICY/versions/3`).expect(404);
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
