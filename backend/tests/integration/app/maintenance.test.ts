import { afterEach, describe, it } from 'vitest';
import config from '#config/index';
import { request } from '../utils/request.js';

describe('maintenance', () => {
  afterEach(() => {
    config.maintenance = false;
  });

  it('should respond with `503` status code when maintenance mode is enabled', async () => {
    config.maintenance = true;

    await request().get(`/api/v1/events`).expect(503);
  });

  it('should keep the health check up when maintenance mode is enabled', async () => {
    config.maintenance = true;

    await request().get(`/api/v1/health`).expect(200);
  });

  it('should respond with `200` status code when maintenance mode is disabled', async () => {
    await request().get(`/api/v1/events`).expect(200);
  });
});
