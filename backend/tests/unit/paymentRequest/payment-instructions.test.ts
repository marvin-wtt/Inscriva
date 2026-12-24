import { describe, expect, it } from 'vitest';
import {
  insertInstructionsBlock,
  renderInstructionsHtml,
  renderInstructionsText,
} from '#app/registration/messages/payment-instructions.markup';

const labels = {
  bankTransfer: 'Bank transfer',
  holder: 'Account holder',
  iban: 'IBAN',
  bic: 'BIC',
  amount: 'Amount',
  reference: 'Reference',
  cash: 'Cash at the event',
  payPage: 'Open payment page',
};

const transfer = {
  kind: 'bank_transfer' as const,
  holder: 'Verein <e.V.>',
  iban: 'DE89370400440532013000',
  bic: null,
};

const values = (
  options: Parameters<typeof renderInstructionsHtml>[0]['options'],
) => ({
  options,
  amount: '100,00 €',
  reference: 'K7MX-0042',
  payUrl: null as string | null,
});

describe('renderInstructionsHtml', () => {
  it('lays a transfer out with amount and reference, escaped', () => {
    const html = renderInstructionsHtml(values([transfer]), labels);

    expect(html).toContain('DE89 3704 0044 0532 0130 00');
    expect(html).toContain('100,00 €');
    expect(html).toContain('K7MX-0042');
    expect(html).toContain('Verein &lt;e.V.&gt;');
    expect(html).not.toContain('BIC');
  });

  it('prints the cash line', () => {
    expect(renderInstructionsHtml(values([{ kind: 'cash' }]), labels)).toBe(
      '<p style="margin:0 0 1em 0;">Cash at the event</p>',
    );
  });

  it('ends with the link to the payment page', () => {
    expect(
      renderInstructionsHtml(
        { ...values([{ kind: 'cash' }]), payUrl: 'https://x.test/pay/a' },
        labels,
      ),
    ).toContain('<a href="https://x.test/pay/a">Open payment page</a></p>');
  });

  it('is empty without an option, link or not', () => {
    expect(
      renderInstructionsHtml(
        { ...values([]), payUrl: 'https://x.test/pay/a' },
        labels,
      ),
    ).toBe('');
  });
});

describe('renderInstructionsText', () => {
  it('puts a transfer on one line', () => {
    expect(renderInstructionsText(values([transfer]), labels)).toBe(
      'Bank transfer, Account holder: Verein <e.V.>, IBAN: DE89 3704 0044 0532 0130 00, Amount: 100,00 €, Reference: K7MX-0042',
    );
  });
});

describe('insertInstructionsBlock', () => {
  it('replaces a paragraph holding only the placeholder', () => {
    expect(
      insertInstructionsBlock('<p>a</p><p>ph</p><p>b</p>', 'ph', '<table/>'),
    ).toBe('<p>a</p><table/><p>b</p>');
  });
});
