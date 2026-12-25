import { describe, expect, it } from 'vitest';
import { mockDeep } from 'vitest-mock-extended';
import type { PrismaTransaction } from '#core/database/transaction';
import type { File } from '#generated/prisma/client';
import { fileSlotPath } from '@inscriva/common/form';
import {
  customFileSlots,
  linkedProofFiles,
  lockProofFiles,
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

describe('linkedProofFiles', () => {
  const form = {
    elements: [
      { type: 'boolean', name: 'rules', title: '[Rules]({_file.rules})' },
      { type: 'boolean', name: 'toc', title: '[Terms]({_file.toc})' },
    ],
  };
  const file = (id: string, field: string, group: string | null) =>
    ({
      id,
      field,
      group,
      locale: null,
      uploadStatus: 'READY',
      accessLevel: 'public',
      createdAt: new Date('2026-01-01'),
    }) as File;
  const proofLinking = (path: string) => [`[Rules](${path})`];

  it('keeps the file each proof link served, for the group', () => {
    const event = {
      id: 'event-1',
      form,
      countries: ['de', 'fr'],
      slotFiles: [
        file('generic', 'rules', null),
        file('french', 'rules', 'fr'),
        file('terms', 'toc', null),
      ],
    };
    const proof = proofLinking(
      fileSlotPath('event-1', 'rules', { locale: 'de', group: 'fr' }),
    );

    const kept = linkedProofFiles(event, proof, 'de', 'fr');

    // The terms are linked by the form, but not by a proof text.
    expect([...kept].map(([slot, { id }]) => [slot, id])).toEqual([
      ['rules', 'french'],
    ]);
  });

  it("resolves a link without a group to the event's only group", () => {
    const event = {
      id: 'event-1',
      form,
      countries: ['fr'],
      slotFiles: [
        file('generic', 'rules', null),
        file('french', 'rules', 'fr'),
      ],
    };
    const proof = proofLinking(fileSlotPath('event-1', 'rules'));

    expect(linkedProofFiles(event, proof, 'en', null).get('rules')?.id).toBe(
      'french',
    );
  });

  it('does not keep a private file, which the link refused', () => {
    const event = {
      id: 'event-1',
      form,
      countries: ['fr'],
      slotFiles: [
        { ...file('internal', 'rules', null), accessLevel: 'private' },
      ],
    };
    const proof = proofLinking(fileSlotPath('event-1', 'rules'));

    expect(linkedProofFiles(event, proof, 'en', null).size).toBe(0);
  });

  it('finds a file whose slot differs in letter case', () => {
    const event = {
      id: 'event-1',
      form,
      countries: ['fr'],
      slotFiles: [file('rules-file', 'Rules', null)],
    };
    const proof = proofLinking(fileSlotPath('event-1', 'rules'));

    expect(linkedProofFiles(event, proof, 'en', null).get('rules')?.id).toBe(
      'rules-file',
    );
  });
});

describe('lockProofFiles', () => {
  const linked = new Map([['toc', { id: 'f1' }]]);

  it('takes the current row, such as an upload finished since', async () => {
    const tx = mockDeep<PrismaTransaction>();
    const current = { id: 'f1', uploadStatus: 'READY' } as File;
    tx.file.findMany.mockResolvedValue([current]);

    expect((await lockProofFiles(tx, linked)).get('toc')).toBe(current);
  });

  it('refuses the submission when a file was deleted since', async () => {
    const tx = mockDeep<PrismaTransaction>();
    tx.file.findMany.mockResolvedValue([]);

    await expect(lockProofFiles(tx, linked)).rejects.toMatchObject({
      statusCode: 409,
    });
  });

  it('reads nothing when no file is linked', async () => {
    const tx = mockDeep<PrismaTransaction>();

    expect((await lockProofFiles(tx, new Map())).size).toBe(0);
    expect(tx.file.findMany).not.toHaveBeenCalled();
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
