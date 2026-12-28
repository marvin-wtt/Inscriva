import type { Identifiable } from './Identifiable.js';
import type { Translatable } from './Translatable.js';
import type { SpecialCategoryDataKey } from '../privacy/catalogue.js';

export const INTERNAL_FIELD_TYPES = [
  'CHECKBOX',
  'TEXT',
  'CHOICE',
  'NUMBER',
  'DATE',
  'FILE',
] as const;

export type InternalFieldType = (typeof INTERNAL_FIELD_TYPES)[number];

export interface InternalFieldOption {
  /** What a registration stores; never changes, unlike the label. */
  value: string;
  label: Translatable;
}

/**
 * What the team notes about each participant, never shown to registrants
 * (architecture/internal-fields.md). Its values are the registration's
 * `customData.<key>`, or `customFiles.<key>` for a file.
 */
export interface InternalField extends Identifiable {
  /** Names the value in registrations and expressions; never changes. */
  key: string;
  label: Translatable;
  type: InternalFieldType;
  /** The options of a `CHOICE`, null for every other type. */
  options: InternalFieldOption[] | null;
  /** The special category it holds: kept out of mails, deleted with the rest. */
  privacyCategory: SpecialCategoryDataKey | null;
  /** Hidden from all lists, its values kept but read-only. */
  archivedAt: string | null;
}

/** A new option has no value yet: the server derives it from the label. */
export type InternalFieldOptionData = Omit<InternalFieldOption, 'value'> & {
  value?: string | undefined;
};

export interface InternalFieldCreateData {
  label: Translatable;
  type: InternalFieldType;
  options?: InternalFieldOptionData[] | null | undefined;
  privacyCategory?: SpecialCategoryDataKey | null | undefined;
}

export interface InternalFieldUpdateData {
  label?: Translatable | undefined;
  type?: InternalFieldType | undefined;
  options?: InternalFieldOptionData[] | null | undefined;
  privacyCategory?: SpecialCategoryDataKey | null | undefined;
  archived?: boolean | undefined;
}
