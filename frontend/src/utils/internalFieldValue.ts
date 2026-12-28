import type {
  InternalField,
  InternalFieldType,
  Translatable,
} from '@inscriva/common/entities';
import { stringifyCsvValue } from '@/utils/csvValueFormatter';

export interface InternalValueFormat {
  translate: (value: Translatable) => string;
  /** What a ticked checkbox reads; one that isn't stays empty. */
  yesLabel: string;
  date: (isoDate: string) => string;
}

const FORMATTERS: Record<
  InternalFieldType,
  (value: unknown, field: InternalField, format: InternalValueFormat) => string
> = {
  CHECKBOX: (value, _field, { yesLabel }) => (value === true ? yesLabel : ''),
  TEXT: stringifyCsvValue,
  CHOICE: (value, { options }, { translate }) => {
    const option = options?.find((option) => option.value === value);

    return option ? translate(option.label) : stringifyCsvValue(value);
  },
  NUMBER: stringifyCsvValue,
  DATE: (value, _field, { date }) =>
    typeof value === 'string' ? date(value) : stringifyCsvValue(value),
  FILE: stringifyCsvValue,
};

/** An internal field's value as text, for lists, print and CSV. */
export function internalValueText(
  field: InternalField,
  value: unknown,
  format: InternalValueFormat,
): string {
  return value == null ? '' : FORMATTERS[field.type](value, field, format);
}
