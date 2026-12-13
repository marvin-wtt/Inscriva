import { describe, expect, it } from 'vitest';
import {
  differingProofPaths,
  proofWordings,
} from '../../../../src/domain/registration/index.js';

describe('differingProofPaths', () => {
  const a = { context: [], title: 'A', answer: [{ value: 'yes' }] };
  const b = { context: [], title: 'B' };

  it('ignores answers and the order of the records', () => {
    expect(
      differingProofPaths(
        proofWordings({ a, b }),
        proofWordings({ b, a: { ...a, answer: [{ value: 'no' }] } }),
      ),
    ).toEqual([]);
  });

  it('names records with other wording, or on one side only', () => {
    expect(
      differingProofPaths(
        proofWordings({ a, b }),
        proofWordings({ a: { ...a, title: 'A2' }, c: b }),
      ),
    ).toEqual(['a', 'b', 'c']);
  });
});
