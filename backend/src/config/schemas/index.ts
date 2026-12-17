import { z } from 'zod';
import { MainEnvSchema } from './main.schema.js';
import { AuthEnvSchema, refineWebauthn } from './auth.schema.js';
import { EmailEnvSchema } from './email.schema.js';
import { StorageEnvSchema } from './storage.schema.js';
import { CsrfEnvSchema } from './csrf.schema.js';
import { DatabaseEnvSchema } from './database.schema.js';
import { RedisEnvSchema } from './redis.schema.js';
import { QueueEnvSchema } from './queue.schema.js';
import { RealtimeEnvSchema } from './realtime.schema.js';
import { TranslationEnvSchema } from './translation.schema.js';
import { ReceiptScanEnvSchema } from './receipt-scan.schema.js';
import { CaptchaEnvSchema } from './captcha.schema.js';
import { MetricsEnvSchema } from './metrics.schema.js';

export const EnvSchema = z
  .object({})
  .and(MainEnvSchema)
  .and(DatabaseEnvSchema)
  .and(AuthEnvSchema)
  .and(EmailEnvSchema)
  .and(StorageEnvSchema)
  .and(CsrfEnvSchema)
  .and(RedisEnvSchema)
  .and(QueueEnvSchema)
  .and(RealtimeEnvSchema)
  .and(TranslationEnvSchema)
  .and(ReceiptScanEnvSchema)
  .and(CaptchaEnvSchema)
  .and(MetricsEnvSchema)
  .superRefine(refineWebauthn)
  .readonly();

export type Env = z.output<typeof EnvSchema>;
