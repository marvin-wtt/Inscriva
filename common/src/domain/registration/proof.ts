import type {
  ProofRecords,
  ProofWordings,
  ProofWording,
} from '../../entities/index.js';

export function proofWordings(records: ProofRecords): ProofWordings {
  return Object.fromEntries(
    Object.entries(records).map(([path, record]) => [
      path,
      {
        context: record.context,
        title: record.title,
        ...(record.description !== undefined
          ? { description: record.description }
          : {}),
        ...(record.choices !== undefined ? { choices: record.choices } : {}),
      },
    ]),
  );
}

/** Every text the records showed: context, titles, descriptions, choices. */
export function proofTexts(records: ProofWordings): string[] {
  return Object.values(records).flatMap((record) => [
    ...record.context,
    record.title,
    ...(record.description !== undefined ? [record.description] : []),
    ...(record.choices ?? []),
  ]);
}

/** The paths whose wording differs, or that only one side has. */
export function differingProofPaths(
  ours: ProofWordings,
  theirs: ProofWordings,
): string[] {
  const paths = new Set([...Object.keys(ours), ...Object.keys(theirs)]);

  return [...paths]
    .filter((path) => wordingKey(ours[path]) !== wordingKey(theirs[path]))
    .sort();
}

const wordingKey = (wording: ProofWording | undefined): string | null =>
  wording
    ? JSON.stringify([
        wording.context,
        wording.title,
        wording.description ?? null,
        wording.choices ?? null,
      ])
    : null;
