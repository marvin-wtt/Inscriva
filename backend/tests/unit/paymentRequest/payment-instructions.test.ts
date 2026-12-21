import { describe, expect, it } from 'vitest';
import {
  insertInstructionsBlock,
  renderInstructionsHtml,
  renderInstructionsText,
} from '#app/registration/messages/payment-instructions.markup';
import { fundPaymentOptions } from '#app/paymentRequest/payment-options';

const labels = {
  bankTransfer: 'Bank transfer',
  holder: 'Account holder',
  iban: 'IBAN',
  bic: 'BIC',
  amount: 'Amount',
  reference: 'Reference',
  cash: 'Cash at the event',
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
});

describe('fundPaymentOptions', () => {
  const account = {
    kind: 'ACCOUNT' as const,
    bankAccountHolder: 'Verein e.V.',
    bankIban: 'DE89370400440532013000',
    bankBic: 'COBADEFFXXX',
  };

  it('offers a transfer into an account with an IBAN', () => {
    expect(fundPaymentOptions(account)).toEqual([
      {
        kind: 'bank_transfer',
        holder: 'Verein e.V.',
        iban: 'DE89370400440532013000',
        bic: 'COBADEFFXXX',
      },
    ]);
  });

  it('offers nothing for an account without an IBAN', () => {
    expect(fundPaymentOptions({ ...account, bankIban: null })).toEqual([]);
  });

  it('offers cash for a cash box', () => {
    expect(fundPaymentOptions({ ...account, kind: 'CASH' })).toEqual([
      { kind: 'cash' },
    ]);
  });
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

  it('is empty without an option', () => {
    expect(renderInstructionsHtml(values([]), labels)).toBe('');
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
