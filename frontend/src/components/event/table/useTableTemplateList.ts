import { computed, type Ref } from 'vue';
import { untranslated } from '@inscriva/common/utils';
import {
  extractFormFields,
  internalFieldAt,
  valueAtPath,
} from '@inscriva/common/form';
import type {
  EventDetails,
  EventPhase,
  InternalField,
  TableColumnTemplate,
  TableTemplate,
} from '@inscriva/common/entities';
import type {
  CTableColumnTemplate,
  CTableTemplate,
} from '@/types/CTableTemplate';
import {
  internalFieldColumn,
  internalFieldRenderer,
} from '@/components/event/internalFields/internalFieldColumn';
import { useRegistrationHelper } from '@/composables/registrationHelper';
import { usePurgedFields } from '@/composables/purgedData';
import {
  buildLocalTableTemplates,
  type LocalTableTemplate,
} from '@/components/event/table/localTableTemplates';

/** The generated template showing every form answer as submitted. */
export const PLAIN_TEMPLATE_ID = '-1';

/** The plain template's columns: every question of the form. */
export function formQuestionColumns(
  form: EventDetails['form'] | undefined,
): TableColumnTemplate[] {
  if (!form) {
    return [];
  }

  return extractFormFields(form).map<TableColumnTemplate>(
    ({ label, value }) => ({
      name: value,
      label: untranslated(label),
      field: value,
      align: 'left',
      sortable: true,
    }),
  );
}

export interface TableTemplateListInput {
  questions: Ref<TableColumnTemplate[]>;
  templates: Ref<TableTemplate[]>;
  /** The event's fields, archived ones included. */
  internalFields: Ref<InternalField[]>;
  /** Until it has loaded, there are no templates. */
  event: Ref<EventDetails | undefined>;
  /** The event's phase; without one, every template counts as in phase. */
  phase?: Ref<EventPhase | undefined>;
  /** Offer the plain template; hidden, it is still resolvable by id. */
  showPlainTemplate?: Ref<boolean>;
}

/**
 * An event's table templates as the team sees them: stored ones, the hidden
 * local ones and the generated plain one, in picker order.
 */
export function useTableTemplateList(input: TableTemplateListInput) {
  const registrationAccessor = useRegistrationHelper();
  const { isPurged } = usePurgedFields(input.event, input.internalFields);

  function markPurged(column: CTableColumnTemplate): CTableColumnTemplate {
    return isPurged(column.fieldName)
      ? { ...column, purged: true, sortable: false }
      : column;
  }

  function mapColumn(column: TableColumnTemplate): CTableColumnTemplate {
    const internalField = internalFieldAt(
      input.internalFields.value,
      column.field,
    );

    return markPurged({
      ...column,
      field: (row: unknown) => valueAtPath(column.field, row),
      fieldName: column.field,
      ...(internalField
        ? { internalField, renderAs: internalFieldRenderer(internalField) }
        : {}),
    });
  }

  function isForOtherPhases(template: TableTemplate): boolean {
    const phase = input.phase?.value;
    const phases = template.phases ?? [];

    return phase !== undefined && phases.length > 0 && !phases.includes(phase);
  }

  function mapTemplate(
    template: TableTemplate | LocalTableTemplate,
  ): CTableTemplate {
    return {
      ...template,
      forOtherPhases: isForOtherPhases(template),
      columns: template.columns
        .map(mapColumn)
        // Kept in the template, so restoring the field brings it back.
        .filter((column) => !column.internalField?.archivedAt),
    };
  }

  /** A template of just these internal fields, archived ones included. */
  function internalFieldsTemplate(fields: InternalField[]): CTableTemplate {
    return {
      id: 'internal-fields',
      title: {},
      order: 0,
      generated: true,
      actions: false,
      columns: fields.map((field) => mapColumn(internalFieldColumn(field))),
    };
  }

  // Includes hidden templates so they stay resolvable by id (e.g. as a
  // dashboard route target) even though they are kept out of the picker.
  const allTemplates = computed<CTableTemplate[]>(() => {
    const event = input.event.value;
    if (!event) {
      return [];
    }

    const mapped: CTableTemplate[] = input.templates.value.map(mapTemplate);

    // Hidden, frontend-only templates used as deep-link targets.
    for (const local of buildLocalTableTemplates(registrationAccessor, event)) {
      mapped.push(mapTemplate(local));
    }

    // Every answer as submitted, unformatted. Few look at it, so it is offered
    // only when the event's table settings ask for it.
    mapped.push({
      id: PLAIN_TEMPLATE_ID,
      title: {
        en: 'All form answers',
        de: 'Alle Formularantworten',
        fr: 'Toutes les réponses du formulaire',
        pl: 'Wszystkie odpowiedzi z formularza',
        cs: 'Všechny odpovědi z formuláře',
      },
      columns: input.questions.value.map((column) =>
        markPurged({
          ...column,
          field: (row: unknown) => valueAtPath('data.' + column.field, row),
          fieldName: 'data.' + column.field,
        }),
      ),
      order: 99,
      generated: true,
      hidden: !input.showPlainTemplate?.value,
    });

    return mapped.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  });

  // Templates for another phase follow all others, the plain one included.
  const visibleTemplates = computed<CTableTemplate[]>(() => {
    const visible = allTemplates.value.filter((template) => !template.hidden);

    return [
      ...visible.filter((template) => !template.forOtherPhases),
      ...visible.filter((template) => template.forOtherPhases),
    ];
  });

  // Resolved against all templates so hidden targets (dashboard deep links, a
  // plain template that was turned off) can be selected.
  function findTemplate(id: string | null | undefined) {
    return id ? allTemplates.value.find((t) => t.id === id) : undefined;
  }

  // The first template for the current phase. The plain one is only a last
  // resort, so when all are for other phases the first by order stands in;
  // without any template, the plain one does even while hidden.
  function defaultTemplate(): CTableTemplate {
    const visible = allTemplates.value.filter((template) => !template.hidden);
    const fallback = visible[0] ?? findTemplate(PLAIN_TEMPLATE_ID);
    if (!fallback) {
      throw new Error('No templates available');
    }

    return (
      visible.find(
        (template) =>
          !template.forOtherPhases && template.id !== PLAIN_TEMPLATE_ID,
      ) ?? fallback
    );
  }

  return {
    allTemplates,
    visibleTemplates,
    findTemplate,
    defaultTemplate,
    internalFieldsTemplate,
  };
}
