import { describe, expect, it } from 'vitest';
import {
  formatPaymentReference,
  parsePaymentReference,
  transferReference,
} from '../../../../src/domain/payment/index.js';

describe('formatPaymentReference', () => {
  it('pads the number to four digits', () => {
    expect(formatPaymentReference('K7MX', 42)).toBe('K7MX-0042');
  });

  it('keeps longer numbers whole', () => {
    expect(formatPaymentReference('K7MX', 12345)).toBe('K7MX-12345');
  });
});

describe('parsePaymentReference', () => {
  it('reads a reference however it was typed', () => {
    for (const input of ['K7MX-0042', 'k7mx0042', ' K7MX - 42 ']) {
      expect(parsePaymentReference(input)).toEqual({
        code: 'K7MX',
        number: 42,
      });
    }
  });

  it('reads it from the text of a transfer', () => {
    for (const input of [
      'K7MX-0042 Summer Camp',
      'k7mx-0042 2027',
      'K7MX0042 Summer Camp 2027',
      'K7MX 0042 Summer Camp',
    ]) {
      expect(parsePaymentReference(input)).toEqual({
        code: 'K7MX',
        number: 42,
      });
    }
  });

  it('refuses anything else', () => {
    expect(parsePaymentReference('Anna Camp')).toBeNull();
    expect(parsePaymentReference('K7M-0042')).toBeNull();
  });
});

describe('transferReference', () => {
  const of = (text: string | null) => transferReference('K7MX-0042', text);

  it('puts the text after the reference', () => {
    expect(of('Summer Camp 2027')).toBe('K7MX-0042 Summer Camp 2027');
  });

  it('cuts a long text after a whole word', () => {
    expect(of('International Youth Exchange and Leadership Seminar 2027')).toBe(
      'K7MX-0042 International Youth Exchange and',
    );
    expect(of('a'.repeat(60))).toBe(`K7MX-0042 ${'a'.repeat(40)}`);
    expect(of(`${'a'.repeat(20)} ${'b'.repeat(19)} c`)).toBe(
      `K7MX-0042 ${'a'.repeat(20)} ${'b'.repeat(19)}`,
    );
  });

  it('keeps to the characters banks take', () => {
    expect(of('Größe & Été – Łódź 🎉')).toBe('K7MX-0042 Groesse + Ete - Lodz');
  });

  it('is the reference alone without a usable text', () => {
    expect(of(null)).toBe('K7MX-0042');
    expect(of('Літній табір')).toBe('K7MX-0042');
  });
});
