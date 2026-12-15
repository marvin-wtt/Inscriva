import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { metrics } from '#core/metrics/metrics.registry';
import { PrometheusMetricsBackend } from '#core/metrics/prometheus.backend';
import type { MailBase } from '#core/mail/mail.base';
import type { SendMailResult } from '#core/mail/mailer.types';

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn() }));

vi.mock('#core/logger', () => ({
  default: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));
vi.mock('#config/index', () => ({ default: { email: { driver: 'smtp' } } }));
vi.mock('#core/queue/QueueManager', () => ({ QueueManager: class {} }));
vi.mock('#core/mail/mail.factory', () => ({
  MailFactory: class {
    createMailer() {
      return { name: () => 'fake', sendMail };
    }
  },
}));

const { MailService } = await import('#core/mail/mail.service');

class ReminderMail {
  static type = 'reminder';
  build() {
    return Promise.resolve({ messageId: 'm1' });
  }
  afterSend() {}
}

function send(result: SendMailResult) {
  sendMail.mockResolvedValue(result);
  const service = new MailService(
    {} as never,
    {
      create: () => ({}),
    } as never,
  );
  return service.sendMail(new ReminderMail() as unknown as MailBase<unknown>);
}

async function sample(line: string): Promise<number | undefined> {
  const { body } = await metrics.exposition();
  const found = body.split('\n').find((l) => l.startsWith(line));
  return found ? Number(found.split(' ').at(-1)) : undefined;
}

beforeEach(() => {
  metrics.configure(new PrometheusMetricsBackend());
});

afterEach(() => {
  metrics.configure(undefined);
});

describe('mail metrics', () => {
  it('counts a send with refused recipients as partial, not sent', async () => {
    await send({ rejected: ['a@example.com', 'b@example.com'] });

    expect(
      await sample(
        'inscriva_mail_sent_total{type="reminder",outcome="partial"}',
      ),
    ).toBe(1);
    expect(
      await sample('inscriva_mail_sent_total{type="reminder",outcome="sent"}'),
    ).toBeUndefined();
    expect(
      await sample('inscriva_mail_recipients_rejected_total{type="reminder"}'),
    ).toBe(2);
    const { body } = await metrics.exposition();
    expect(body).not.toContain('example.com');
  });

  it('counts a send every recipient accepted as sent', async () => {
    await send({ rejected: [] });

    expect(
      await sample('inscriva_mail_sent_total{type="reminder",outcome="sent"}'),
    ).toBe(1);
    expect(
      await sample('inscriva_mail_recipients_rejected_total'),
    ).toBeUndefined();
  });
});
