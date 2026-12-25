import { describe, expect, it } from 'vitest';
import {
  customFileSlots,
  mergeCustomData,
} from '#app/registration/registration.helper';

describe('customFileSlots', () => {
  it('maps custom file slots to their file ids and skips form files', () => {
    expect(
      customFileSlots([
        { id: 'f1', field: 'custom:consent' },
        { id: 'f2', field: 'session-123' },
        { id: 'f3', field: null },
        { id: 'f4', field: 'custom:photo' },
      ]),
    ).toEqual({ consent: 'f1', photo: 'f4' });
  });
});

describe('mergeCustomData', () => {
  it('changes only the given fields', () => {
    expect(
      mergeCustomData({ arrived: 'yes', paid: '' }, { paid: 'cash' }),
    ).toEqual({ arrived: 'yes', paid: 'cash' });
  });

  it('keeps the siblings of a nested field', () => {
    expect(
      mergeCustomData(
        { travel: { bus: '1', seat: '4' } },
        { travel: { seat: '5' } },
      ),
    ).toEqual({ travel: { bus: '1', seat: '5' } });
  });

  it('removes a field set to null and keeps an empty text', () => {
    expect(
      mergeCustomData({ a: '1', b: '2', c: '3' }, { a: null, b: '' }),
    ).toEqual({ b: '', c: '3' });
  });

  it('replaces lists and values of another type', () => {
    expect(
      mergeCustomData({ a: [1, 2], b: 'text' }, { a: [3], b: { c: 1 } }),
    ).toEqual({ a: [3], b: { c: 1 } });
  });

  it('starts from nothing when no custom data is stored', () => {
    expect(mergeCustomData(null, { a: '1' })).toEqual({ a: '1' });
  });

  it('leaves the stored object unchanged', () => {
    const stored = { travel: { bus: '1' } };
    mergeCustomData(stored, { travel: { bus: '2' } });
    expect(stored).toEqual({ travel: { bus: '1' } });
  });
});
