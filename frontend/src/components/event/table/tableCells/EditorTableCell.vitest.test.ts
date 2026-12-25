import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { QInput } from 'quasar';
import EditorTableCell from '@/components/event/table/tableCells/EditorTableCell.vue';
import type { TableCellProps } from '@/components/event/table/tableCells/TableCellProps';
import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';

installQuasarPlugin();

const updateData = vi.hoisted(() => vi.fn());

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key, locale: { value: 'en' } }),
}));
vi.mock('@/stores/registration-store', () => ({
  useRegistrationsStore: () => ({ updateData }),
}));
vi.mock('@/composables/permissions', () => ({
  usePermissions: () => ({ can: () => true }),
}));
vi.mock('@/composables/objectTranslation', () => ({
  useObjectTranslation: () => ({ to: (value: unknown) => value }),
}));

async function enter(fieldName: string, value: string) {
  const wrapper = mount(EditorTableCell, {
    props: {
      event: {} as TableCellProps['event'],
      printing: false,
      props: {
        value: '',
        row: {
          id: 'registration-1',
          computedData: {},
          customData: { arrived: 'yes', travel: { bus: '1' } },
        },
        col: { name: 'col', label: 'Column', fieldName },
      } as unknown as TableCellProps['props'],
    },
    global: { stubs: { DefaultTableCell: true } },
  });

  await wrapper.find('.editor-cell').trigger('click');
  wrapper.findComponent(QInput).vm.$emit('update:modelValue', value);
  await wrapper.find('textarea').trigger('keydown', { key: 'Enter' });
  await flushPromises();
}

describe('EditorTableCell', () => {
  beforeEach(() => {
    updateData.mockReset().mockResolvedValue(undefined);
  });

  it('saves only its own field, not its copy of the others', async () => {
    await enter('customData.paid', 'cash');

    expect(updateData).toHaveBeenCalledExactlyOnceWith('registration-1', {
      customData: { paid: 'cash' },
    });
  });

  it('saves a nested field without its siblings', async () => {
    await enter('customData.travel.seat', '4');

    expect(updateData).toHaveBeenCalledExactlyOnceWith('registration-1', {
      customData: { travel: { seat: '4' } },
    });
  });
});
