import { describe, expect, it } from 'vitest';
import { UserFactory } from '../../../database/factories/index.js';
import { request } from '../utils/request.js';
import { generateAccessToken } from './utils/token.js';

const profile = (accessToken: string) =>
  request().get('/api/v1/profile').auth(accessToken, { type: 'bearer' });

describe('/api/v1/sessions/', () => {
  describe('GET /api/v1/sessions/', () => {
    it("should list the user's sessions and mark the current one", async () => {
      const user = await UserFactory.create();
      const accessToken = await generateAccessToken(user);
      await generateAccessToken(user);
      await generateAccessToken(await UserFactory.create());

      const { body } = await request()
        .get('/api/v1/sessions')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data).toHaveLength(2);
      expect(
        body.data.filter((session: { current: boolean }) => session.current),
      ).toHaveLength(1);
    });

    it('should respond with a `401` status code when unauthenticated', async () => {
      await request().get('/api/v1/sessions').expect(401);
    });
  });

  describe('DELETE /api/v1/sessions/:sessionId', () => {
    it('should sign out that session', async () => {
      const user = await UserFactory.create();
      const accessToken = await generateAccessToken(user);
      const otherDevice = await generateAccessToken(user);

      const { body } = await request()
        .get('/api/v1/sessions')
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
      const other = body.data.find(
        (session: { current: boolean }) => !session.current,
      );

      await request()
        .delete(`/api/v1/sessions/${other.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      await profile(otherDevice).expect(401);
      await profile(accessToken).expect(200);
    });

    it("should respond with a `404` status code for another user's session", async () => {
      const user = await UserFactory.create();
      const accessToken = await generateAccessToken(user);
      const stranger = await UserFactory.create();
      const strangerToken = await generateAccessToken(stranger);

      const { body } = await request()
        .get('/api/v1/sessions')
        .auth(strangerToken, { type: 'bearer' })
        .expect(200);

      await request()
        .delete(`/api/v1/sessions/${body.data[0].id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(404);

      await profile(strangerToken).expect(200);
    });
  });

  describe('DELETE /api/v1/sessions/', () => {
    it('should sign out every other session', async () => {
      const user = await UserFactory.create();
      const accessToken = await generateAccessToken(user);
      const otherDevice = await generateAccessToken(user);

      await request()
        .delete('/api/v1/sessions')
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      await profile(otherDevice).expect(401);
      await profile(accessToken).expect(200);
    });
  });
});
