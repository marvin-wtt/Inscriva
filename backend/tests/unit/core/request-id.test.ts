import { afterEach, describe, expect, it } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import requestContext from '#core/context/context.middleware';

let server: Server | undefined;

afterEach(async () => {
  await new Promise((resolve) => server?.close(resolve));
});

// The test client connects over loopback, so `loopback` makes it a proxy.
async function requestIdFrom(trustProxy: string | false, sent: string) {
  const app = express();
  app.set('trust proxy', trustProxy);
  app.use(requestContext);
  app.get('/', (_req, res) => {
    res.end();
  });

  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => {
      resolve(s);
    });
  });
  const { port } = server.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${port.toString()}/`, {
    headers: { 'X-Request-Id': sent },
  });
  return response.headers.get('X-Request-Id');
}

describe('request id', () => {
  it('adopts the id a trusted proxy sends', async () => {
    expect(await requestIdFrom('loopback', 'proxy-abc-123')).toBe(
      'proxy-abc-123',
    );
  });

  it('ignores an id from a client that is not a trusted proxy', async () => {
    const id = await requestIdFrom(false, 'chosen-by-client');

    expect(id).not.toBe('chosen-by-client');
    expect(id).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
  });

  it('ignores a malformed id even from a trusted proxy', async () => {
    expect(await requestIdFrom('loopback', 'a b')).not.toBe('a b');
  });
});
