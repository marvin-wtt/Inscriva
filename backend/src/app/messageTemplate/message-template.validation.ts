import { z, type ZodType } from 'zod';
import type {
  MessageTemplateCreateData,
  MessageTemplateUpdateData,
  MessageTemplateQuery,
} from '@inscriva/common/entities';
import { isRenderableTemplate } from '@inscriva/common/message-template';

// One that can't be rendered would fail in the queue: no email, no trace of it.
const templateText = z
  .string()
  .refine(isRenderableTemplate, 'Invalid placeholder or condition');

const show = z.object({
  params: z.object({
    eventId: z.ulid(),
    messageTemplateId: z.ulid(),
  }),
});

const index = z.object({
  params: z.object({
    eventId: z.ulid(),
  }),
  query: z.object({}).partial() satisfies ZodType<MessageTemplateQuery>,
});

const store = z.object({
  params: z.object({
    eventId: z.ulid(),
  }),
  body: z.object({
    // As an event stores its groups; the lookup is case-sensitive.
    group: z.string().length(2).toLowerCase(),
    trigger: z.string(),
    subject: templateText,
    body: templateText,
    priority: z.enum(['low', 'normal', 'high']).optional(),
    attachmentIds: z.array(z.ulid()).optional(),
  }) satisfies ZodType<MessageTemplateCreateData>,
});

const update = z.object({
  params: z.object({
    eventId: z.ulid(),
    messageTemplateId: z.ulid(),
  }),
  body: z
    .object({
      subject: templateText,
      body: templateText,
      priority: z.enum(['low', 'normal', 'high']),
      attachmentIds: z.array(z.ulid()),
      paused: z.boolean(),
    })
    .partial() satisfies ZodType<MessageTemplateUpdateData>,
});

const destroy = z.object({
  params: z.object({
    eventId: z.ulid(),
    messageTemplateId: z.ulid(),
  }),
});

export default {
  show,
  index,
  store,
  update,
  destroy,
};
