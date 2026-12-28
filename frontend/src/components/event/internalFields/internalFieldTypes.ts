import type { Component } from 'vue';
import type { InternalFieldType } from '@inscriva/common/entities';
import InternalChoiceInput from '@/components/event/internalFields/inputs/InternalChoiceInput.vue';
import InternalDateInput from '@/components/event/internalFields/inputs/InternalDateInput.vue';
import InternalNumberInput from '@/components/event/internalFields/inputs/InternalNumberInput.vue';
import InternalTextInput from '@/components/event/internalFields/inputs/InternalTextInput.vue';

/** An input that opens for a value: `v-model` in and out, no store access. */
export interface InternalFieldEditor {
  component: Component;
  /** Typed values are saved on leaving the input, picked ones at once. */
  saves: 'leaving' | 'picking';
}

/** What the app knows about each type of field. */
export const INTERNAL_FIELD_TYPE_INFO: Record<
  InternalFieldType,
  {
    icon: string;
    /** None: filled in without opening anything (a tick, an upload). */
    editor: InternalFieldEditor | null;
  }
> = {
  CHECKBOX: { icon: 'check_box', editor: null },
  TEXT: {
    icon: 'notes',
    editor: { component: InternalTextInput, saves: 'leaving' },
  },
  CHOICE: {
    icon: 'list',
    editor: { component: InternalChoiceInput, saves: 'picking' },
  },
  NUMBER: {
    icon: 'tag',
    editor: { component: InternalNumberInput, saves: 'leaving' },
  },
  DATE: {
    icon: 'event',
    editor: { component: InternalDateInput, saves: 'picking' },
  },
  FILE: { icon: 'attach_file', editor: null },
};
