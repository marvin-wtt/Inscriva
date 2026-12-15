import { z } from 'zod';
import type { TableSettings } from '@inscriva/common/settings';

export const TableSettingsValidation = z.object({
  showPlainTemplate: z.boolean(),
}) satisfies z.ZodType<TableSettings>;
