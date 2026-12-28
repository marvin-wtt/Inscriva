import { storeToRefs } from 'pinia';
import type { InternalField, TableTemplate } from '@inscriva/common/entities';
import { hasInternalValue, internalFieldPath } from '@inscriva/common/form';
import { useRegistrationsStore } from '@/stores/registration-store';
import { useTemplateStore } from '@/stores/template-store';

export interface InternalFieldUsage {
  /** The lists with a column of it. */
  lists: TableTemplate[];
  /** Whether registrations hold values; assumed when they aren't loaded. */
  used: boolean;
  /** How many registrations hold a value. */
  values: number;
  /** The options they hold, for a choice. */
  options: string[];
}

/**
 * Where a field is used, from what the page has loaded. For the wording and
 * the offered actions only: the server checks for itself.
 */
export function useInternalFieldUsage() {
  const { data: registrations } = storeToRefs(useRegistrationsStore());
  const { data: templates } = storeToRefs(useTemplateStore());

  return (field: InternalField): InternalFieldUsage => {
    const path = internalFieldPath(field);
    const holding = (registrations.value ?? []).filter((registration) =>
      hasInternalValue(field, registration),
    );

    return {
      lists: (templates.value ?? []).filter((template) =>
        template.columns.some((column) => column.field === path),
      ),
      used: !registrations.value || holding.length > 0,
      values: holding.length,
      options: [
        ...new Set(
          holding.flatMap(({ customData }) => {
            const value = customData?.[field.key];
            return typeof value === 'string' ? [value] : [];
          }),
        ),
      ],
    };
  };
}
