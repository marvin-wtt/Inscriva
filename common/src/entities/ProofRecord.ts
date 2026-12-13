/** One line of an answer: a cell, a comment or "Other" text has a label. */
export interface ProofAnswer {
  label?: string;
  value: string;
  /** The answer path of a nested question it came from, for the purge. */
  path?: string;
}

/**
 * A question kept as proof, as the registrant saw it: texts with placeholders
 * filled, before Markdown. A sensitive question keeps its wording only.
 */
export interface ProofRecord {
  /** Titles and descriptions of the page, panels and containers above it. */
  context: string[];
  title: string;
  description?: string;
  choices?: string[];
  answer?: ProofAnswer[];
  sensitive?: true;
}

/** By answer path (`kids.0.swim`). */
export type ProofRecords = Record<string, ProofRecord>;

/** A record without its answer: what the person read. */
export type ProofWording = Pick<
  ProofRecord,
  'context' | 'title' | 'description' | 'choices'
>;

/** By answer path, like {@link ProofRecords}. */
export type ProofWordings = Record<string, ProofWording>;
