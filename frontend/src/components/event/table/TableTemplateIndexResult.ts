import type { TableTemplate } from '@inscriva/common/entities';

/** What the table templates dialog hands back on OK. */
export interface TableTemplateIndexResult {
  templates: TableTemplate[];
  /** The event's `tables` setting: offer the plain template. */
  showPlainTemplate: boolean;
}
