import { z } from 'zod';

const destroy = z.object({
  params: z.object({
    sessionId: z.string(),
  }),
});

export default {
  destroy,
};
