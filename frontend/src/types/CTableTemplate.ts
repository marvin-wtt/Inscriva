import type {
  InternalField,
  Registration,
  TableColumnTemplate,
  TableTemplate,
} from '@inscriva/common/entities';

type FieldResolver = (row: unknown) => unknown;

export interface CTableColumnTemplate extends Omit<
  TableColumnTemplate,
  'field'
> {
  field: string | FieldResolver;
  fieldName: string;
  /** Its answers were deleted (architecture/privacy.md, 8): not sortable or searchable. */
  purged?: boolean;
  /** The internal field it shows; none if it is missing or another column. */
  internalField?: InternalField;
  /** Compares two of its values, if not by the values themselves. */
  sort?: (a: unknown, b: unknown) => number;
}
export interface CTableTemplate extends Omit<TableTemplate, 'columns'> {
  columns: CTableColumnTemplate[];
  /**
   * Local (frontend-only) templates set this so they stay out of the template
   * picker. They are still resolvable by id, e.g. as a dashboard route target.
   */
  hidden?: boolean;
  /**
   * Runtime predicate applied on top of the declarative filters. Used by local
   * templates whose condition cannot be expressed as a filter string (e.g.
   * "missing contact details" or "age outside the event range").
   */
  localFilter?: (registration: Registration) => boolean;
  /** Its `phases` exclude the event's current phase. */
  forOtherPhases?: boolean;
}
