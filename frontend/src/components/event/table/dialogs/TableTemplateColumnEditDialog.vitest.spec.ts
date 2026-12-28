import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { Dialog, QDialog, QSelect } from 'quasar';
import { DOMWrapper, mount } from '@vue/test-utils';
import { nextTick, reactive, ref } from 'vue';
import type {
  EventDetails,
  InternalField,
  TableColumnTemplate,
} from '@inscriva/common/entities';
import { TableTemplateReferenceChecker } from '@inscriva/common/form';
import TableTemplateColumnEditDialog from '@/components/event/table/dialogs/TableTemplateColumnEditDialog.vue';

installQuasarPlugin({
  components: { QDialog },
  plugins: { Dialog },
});

const store = vi.hoisted(() => ({ fields: [] as InternalField[] }));

vi.mock('@/composables/permissions', () => ({
  usePermissions: () => ({ can: () => true }),
}));
vi.mock('@/stores/internal-field-store', () => ({
  useInternalFieldStore: () => reactive({ data: ref(store.fields) }),
}));

const event = {
  id: 'e1',
  locales: ['en'],
  form: {
    elements: [
      { type: 'text', name: 'first_name' },
      { type: 'radiogroup', name: 'leave', choices: ['alone', 'none'] },
    ],
  },
} as unknown as EventDetails;

function field(overrides: Partial<InternalField>): InternalField {
  return {
    id: overrides.key ?? 'f',
    label: { default: 'Arrived' },
    type: 'TEXT',
    options: null,
    privacyCategory: null,
    archivedAt: null,
    ...overrides,
  } as InternalField;
}

async function open(
  column: Pick<TableColumnTemplate, 'field'> & Partial<TableColumnTemplate>,
  registrations?: object[],
) {
  const wrapper = mount(TableTemplateColumnEditDialog, {
    props: {
      column: {
        name: 'col',
        label: { default: 'Col' },
        source: 'form',
        ...column,
      },
      event,
      getChecker: () =>
        new TableTemplateReferenceChecker(
          event.form,
          store.fields,
          registrations,
        ),
    },
  });
  wrapper.findComponent(QDialog).vm.show();
  await nextTick();

  return wrapper;
}

const body = () => new DOMWrapper(document.body);
const warnings = (kind: 'field' | 'value') =>
  body()
    .findAll(`[data-test="column-${kind}-warning"]`)
    .map((warning) => warning.text());

describe('TableTemplateColumnEditDialog', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    store.fields = [];
  });

  it('warns under the field input when the form lacks the field', async () => {
    const wrapper = await open({ field: 'data.last_name' });

    // Global messages aren't loaded in tests: `t` returns the key.
    expect(warnings('field')).toEqual(['warning tableTemplates.issue.field']);
    wrapper.unmount();
  });

  it('says when registrations still hold the removed field', async () => {
    const wrapper = await open({ field: 'data.last_name' }, [
      { data: { last_name: 'Doe' } },
    ]);

    expect(warnings('field')).toEqual([
      'warning tableTemplates.issue.fieldInUse',
    ]);
    wrapper.unmount();
  });

  it('warns about icon-mapped values no choice has', async () => {
    const wrapper = await open({
      field: 'data.leave',
      renderAs: 'icon_mapping',
      renderOptions: { mappings: [{ value: 'alone' }, { value: 'group' }] },
    });

    expect(warnings('field')).toEqual([]);
    expect(warnings('value')).toEqual(['warning tableTemplates.issue.value']);
    wrapper.unmount();
  });

  it('shows an internal field by name, taking how it shows from its type', async () => {
    store.fields = [
      field({ key: 'arrived', type: 'CHECKBOX' }),
      field({
        key: 'old',
        label: { default: 'Old' },
        archivedAt: '2026-01-01',
      }),
    ];
    const wrapper = await open({
      field: 'customData.arrived',
      source: 'custom',
      renderAs: 'editor',
    });

    const select = wrapper
      .findAllComponents(QSelect)
      .find((c) => c.props('label') === 'internalFields.title')!;
    // Archived ones aren't offered; the checker built before it isn't believed.
    expect(select.props('options')).toEqual([
      expect.objectContaining({ value: 'customData.arrived' }),
    ]);
    expect(warnings('field')).toEqual([]);
    wrapper.unmount();
  });

  it('warns when the internal field is gone', async () => {
    store.fields = [];
    const wrapper = await open({ field: 'customData.gone', source: 'custom' });

    expect(warnings('field')).toEqual([
      'warning tableTemplates.issue.internalField',
    ]);
    wrapper.unmount();
  });

  it('shows no warning for a field the form has', async () => {
    const wrapper = await open({ field: 'data.first_name' });

    expect(warnings('field')).toEqual([]);
    expect(warnings('value')).toEqual([]);
    wrapper.unmount();
  });
});
