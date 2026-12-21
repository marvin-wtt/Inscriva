import { describe, expect, it } from 'vitest';
import type { File } from '#generated/prisma/client';
import { fileSlotPath } from '@inscriva/common/form';
import {
  customFileSlots,
  linkedProofFiles,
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
  const proofLinking = (path: string) => ({
    rules: { context: [], title: `[Rules](${path})` },
  });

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
});
