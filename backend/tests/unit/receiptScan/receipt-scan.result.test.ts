import { describe, expect, it } from 'vitest';
import type { DocumentFieldOutput } from '@azure-rest/ai-document-intelligence';
import {
  MIN_CONFIDENCE,
  receiptOf,
} from '#app/receiptScan/providers/azure-document-intelligence.provider';
import { toScanResult } from '#app/receiptScan/receipt-scan.result';

function field(
  value: Partial<DocumentFieldOutput>,
  confidence = 0.9,
): DocumentFieldOutput {
  return { type: 'string', confidence, ...value } as DocumentFieldOutput;
}

describe('receiptOf', () => {
  it('reads total, currency, date and merchant', () => {
    const receipt = receiptOf({
      Total: field({ valueCurrency: { amount: 47.8, currencyCode: 'EUR' } }),
      TransactionDate: field({ valueDate: '2026-12-07' }),
      MerchantName: field({ valueString: ' Bäckerei Müller ' }),
    });

    expect(receipt).toEqual({
      total: 47.8,
      currency: 'EUR',
      date: '2026-12-07',
      vendor: 'Bäckerei Müller',
    });
  });

  it('leaves out fields read without confidence', () => {
    const receipt = receiptOf({
      Total: field({ valueCurrency: { amount: 12 } }, MIN_CONFIDENCE - 0.01),
      MerchantName: field({ valueString: 'Shop' }),
    });

    expect(receipt.total).toBeUndefined();
    expect(receipt.vendor).toBe('Shop');
  });

  it('reads nothing from a receipt without fields', () => {
    expect(receiptOf({})).toEqual({
      total: undefined,
      currency: undefined,
      date: undefined,
      vendor: undefined,
    });
  });
});

describe('toScanResult', () => {
  it('converts the total to minor units of its currency', () => {
    expect(toScanResult({ total: 1.005, currency: 'EUR' }, 'EUR').amount).toBe(
      101,
    );
    expect(toScanResult({ total: 1200, currency: 'JPY' }, 'EUR')).toEqual(
      expect.objectContaining({ amount: 1200, currency: 'JPY' }),
    );
  });

  it("falls back to the event's currency when the receipt names none or an unknown one", () => {
    expect(toScanResult({ total: 5 }, 'EUR')).toEqual(
      expect.objectContaining({ amount: 500, currency: 'EUR' }),
    );
    expect(toScanResult({ total: 5, currency: 'XX1' }, 'EUR').currency).toBe(
      'EUR',
    );
  });

  it('drops a total that is not a positive amount', () => {
    const result = toScanResult({ total: 0, currency: 'EUR' }, 'EUR');

    expect(result.amount).toBeUndefined();
    expect(result.currency).toBeUndefined();
  });

  it('drops a date not in YYYY-MM-DD form', () => {
    expect(toScanResult({ date: '07.12.2026' }, 'EUR').date).toBeUndefined();
  });
});
