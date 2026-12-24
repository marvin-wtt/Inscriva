import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { QCheckbox, QInput } from 'quasar';
import type { InternalField } from '@inscriva/common/entities';
import EditorTableCell from '@/components/event/table/tableCells/EditorTableCell.vue';
import type { TableCellProps } from '@/components/event/table/tableCells/TableCellProps';
import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';

installQuasarPlugin();

const updateInternalValues = vi.hoisted(() => vi.fn());
const can = vi.hoisted(() => vi.fn());

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key, d: String }),
}));
vi.mock('@/stores/registration-store', () => ({
  useRegistrationsStore: () => ({ updateInternalValues }),
}));
vi.mock('@/composables/permissions', () => ({
  usePermissions: () => ({ can }),
}));
vi.mock('@/composables/objectTranslation', () => ({
  useObjectTranslation: () => ({ to: (value: unknown) => value }),
}));

function field(overrides: Partial<InternalField> = {}): InternalField {
  return {
    id: 'f1',
    key: 'paid',
    type: 'TEXT',
    options: null,
    privacyCategory: null,
    archivedAt: null,
    ...overrides,
  } as InternalField;
}

function mountCell(
  internalField: InternalField | undefined,
  value: unknown = undefined,
  { event = {}, printing = false }: { event?: object; printing?: boolean } = {},
) {
  return mount(EditorTableCell, {
    props: {
      event: event as TableCellProps['event'],
      printing,
      props: {
        value,
        row: { id: 'registration-1', computedData: {}, customData: {} },
        col: { name: 'col', label: 'Column', internalField },
      } as unknown as TableCellProps['props'],
    },
    global: { stubs: { DefaultTableCell: true } },
  });
}

async function enter(wrapper: ReturnType<typeof mountCell>, value: string) {
  await wrapper.find('[data-test="internal-value"]').trigger('click');
  wrapper.findComponent(QInput).vm.$emit('update:modelValue', value);
  await flushPromises();
}

const editable = (wrapper: ReturnType<typeof mountCell>) =>
  wrapper.find('[data-test^="internal-"]').exists();

describe('EditorTableCell', () => {
  beforeEach(() => {
    updateInternalValues.mockReset().mockResolvedValue(undefined);
    can.mockReset().mockReturnValue(true);
  });

  it('saves only its own field on Enter', async () => {
    const wrapper = mountCell(field());
    await enter(wrapper, 'cash');
    await wrapper.find('textarea').trigger('keydown', { key: 'Enter' });
    await flushPromises();

    expect(updateInternalValues).toHaveBeenCalledExactlyOnceWith(
      'registration-1',
      { customData: { paid: 'cash' } },
    );
  });

  it('saves when the focus leaves the input', async () => {
    const wrapper = mountCell(field());
    await enter(wrapper, 'cash');
    await wrapper.find('textarea').trigger('focusout');
    await flushPromises();

    expect(updateInternalValues).toHaveBeenCalledTimes(1);
  });

  it('saves nothing on Escape or without a change', async () => {
    const cancelled = mountCell(field(), 'cash');
    await enter(cancelled, 'card');
    await cancelled.find('textarea').trigger('keydown', { key: 'Escape' });
    const unchanged = mountCell(field(), 'cash');
    await enter(unchanged, 'cash');
    await unchanged.find('textarea').trigger('keydown', { key: 'Enter' });
    await flushPromises();

    expect(updateInternalValues).not.toHaveBeenCalled();
  });

  it("keeps a colleague's change when left without typing", async () => {
    const wrapper = mountCell(field(), 'Bus 1');
    await wrapper.find('[data-test="internal-value"]').trigger('click');
    await wrapper.setProps({
      props: { ...wrapper.props('props'), value: 'Bus 2' },
    });
    await wrapper.find('textarea').trigger('focusout');
    await flushPromises();

    expect(updateInternalValues).not.toHaveBeenCalled();
    expect(wrapper.find('textarea').exists()).toBe(false);
  });

  it('keeps the input open when saving failed', async () => {
    updateInternalValues.mockRejectedValue(new Error());
    const wrapper = mountCell(field());
    await enter(wrapper, 'cash');
    await wrapper.find('textarea').trigger('keydown', { key: 'Enter' });
    await flushPromises();

    expect(wrapper.find('textarea').exists()).toBe(true);
  });

  it('clears a field with its empty text', async () => {
    const wrapper = mountCell(field(), 'cash');
    await enter(wrapper, '  ');
    await wrapper.find('textarea').trigger('keydown', { key: 'Enter' });
    await flushPromises();

    expect(updateInternalValues).toHaveBeenCalledExactlyOnceWith(
      'registration-1',
      { customData: { paid: null } },
    );
  });

  it.each([
    [undefined, true, true],
    [true, false, null],
  ])('ticks in place: from %s to %s', async (value, checked, saved) => {
    const wrapper = mountCell(field({ type: 'CHECKBOX' }), value);
    wrapper.findComponent(QCheckbox).vm.$emit('update:modelValue', checked);
    await flushPromises();

    expect(updateInternalValues).toHaveBeenCalledExactlyOnceWith(
      'registration-1',
      { customData: { paid: saved } },
    );
  });

  it('is read-only where nothing can be written', () => {
    expect(editable(mountCell(field()))).toBe(true);
    expect(editable(mountCell(undefined))).toBe(false);
    expect(editable(mountCell(field({ archivedAt: '2026-01-01' })))).toBe(
      false,
    );
    expect(editable(mountCell(field(), 'x', { printing: true }))).toBe(false);

    can.mockReturnValue(false);
    expect(editable(mountCell(field()))).toBe(false);
  });

  it('is read-only for a sensitive field once such data was deleted', () => {
    const event = { sensitiveDataPurgedAt: '2026-01-01' };

    expect(
      editable(
        mountCell(field({ privacyCategory: 'health' }), null, { event }),
      ),
    ).toBe(false);
    expect(editable(mountCell(field(), null, { event }))).toBe(true);
  });
});
