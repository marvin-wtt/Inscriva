import { z, type ZodType } from 'zod';
import type { ReceiptScanData } from '@inscriva/common/entities';

const eventParams = z.object({ eventId: z.ulid() });

const status = z.object({ params: eventParams });

const scan = z.object({
  params: eventParams,
  body: z.object({ fileId: z.ulid() }) satisfies ZodType<ReceiptScanData>,
});

export default { status, scan };
