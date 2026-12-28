import { z } from 'zod';

export const RealtimeEnvSchema = z.object({
  REALTIME_DRIVER: z
    .enum(['redis', 'memory'])
    .readonly()
    .describe(
      'The realtime event bus driver. Several instances need redis, or a ' +
        'change reaches only the clients of the instance that made it.',
    )
    .default('memory'),
});
