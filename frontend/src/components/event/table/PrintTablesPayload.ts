import type {
  EventDetails,
  InternalField,
  Registration,
  TableColumnTemplate,
  TableTemplate,
} from '@inscriva/common/entities';

export interface PrintTablesPayload {
  timestamp?: string;
  locale?: string;

  questions: TableColumnTemplate[];
  registrations: Registration[];
  event: EventDetails;
  internalFields: InternalField[];

  templates: TableTemplate[];
  // Empty prints every group.
  groups?: string[];
}

/** Reported back to the app once the tables were printed. */
export interface PrintTablesResult {
  /** Tables shrunk so far to fit the page that they are hard to read. */
  smallTables: { templateId: string; scale: number }[];
}

export interface PrintTablesSelection {
  templateIds: string[];
  groups: string[];
}
