import { z } from 'zod';

export const MetricsEnvSchema = z.object({
  METRICS_ENABLED: z
    .stringbool()
    .default(false)
    .describe(
      'Serve Prometheus metrics on a separate, internal port (METRICS_PORT). ' +
        'Never route that port through the public reverse proxy.',
    ),
  METRICS_PORT: z.coerce
    .number()
    .min(1)
    .max(65535)
    .default(9464)
    .describe('The port the metrics endpoint listens on, apart from APP_PORT.'),
  METRICS_HOST: z
    .string()
    .default('127.0.0.1')
    .describe(
      'The interface the metrics endpoint binds to. The default is reachable ' +
        'from the same host only; in Docker, set 0.0.0.0 so a scraper on the ' +
        'container network can reach it.',
    ),
  METRICS_TOKEN: z
    .string()
    .min(16)
    .optional()
    .describe(
      'Bearer token the scraper must send. Unset leaves the endpoint open to ' +
        'anyone who can reach METRICS_PORT.',
    ),
});
