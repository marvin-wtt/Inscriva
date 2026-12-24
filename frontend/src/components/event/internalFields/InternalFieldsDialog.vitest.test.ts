import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { reactive, ref } from 'vue';
import { Dialog, QDialog } from 'quasar';
import type * as Quasar from 'quasar';
import type {
  EventDetails,
  InternalField,
  Registration,
  TableTemplate,
} from '@inscriva/common/entities';
import ResponsiveMenu from '@/components/common/ResponsiveMenu.vue';
import InternalFieldsDialog from './InternalFieldsDialog.vue';

installQuasarPlugin({ components: { QDialog }, plugins: { Dialog } });

const can = vi.hoisted(() => vi.fn());
const dialog = vi.hoisted(() => vi.fn());
const settings = vi.hoisted(() => ({ value: {} }));
const stores = vi.hoisted(() => ({
  fields: [] as InternalField[],
  templates: [] as TableTemplate[],
  registrations: [] as Registration[],
}));
const createEntry = vi.hoisted(() => vi.fn());
const updateEntry = vi.hoisted(() => vi.fn());
const updateList = vi.hoisted(() => vi.fn());

vi.mock('@/stores/internal-field-store', () => ({
  useInternalFieldStore: () =>
    reactive({ data: ref(stores.fields), createEntry, updateEntry }),
}));
vi.mock('@/stores/template-store', () => ({
  useTemplateStore: () =>
    reactive({ data: ref(stores.templates), updateEntry: updateList }),
}));
vi.mock('@/stores/registration-store', () => ({
  useRegistrationsStore: () => reactive({ data: ref(stores.registrations) }),
}));

vi.mock('quasar', async (original) => {
  const quasar = await original<typeof Quasar>();
  return {
    ...quasar,
    useQuasar: () => ({ ...quasar.useQuasar(), dialog }),
  };
});
vi.mock('@/composables/permissions', () => ({
  usePermissions: () => ({ can }),
}));
vi.mock('@/composables/objectTranslation', () => ({
  useObjectTranslation: () => ({
    to: (value: { default: string }) => value.default,
  }),
}));
vi.mock('@/composables/internalFieldSettings', () => ({
  useInternalFieldSettings: () => ({ settings: settings.value }),
}));

function field(
  key: string,
  overrides: Partial<InternalField> = {},
): InternalField {
  return {
    id: key,
    key,
    label: { default: key },
    type: 'TEXT',
    options: null,
    privacyCategory: null,
    archivedAt: null,
    ...overrides,
  };
}

const list = {
  id: 'l1',
  title: { default: 'Arrivals' },
  columns: [
    { name: 'used', label: { default: 'used' }, field: 'customData.used' },
  ],
} as unknown as TableTemplate;
const generated = { ...list, id: 'g', generated: true } as TableTemplate;

async function open() {
  const wrapper = mount(InternalFieldsDialog, {
    props: { event: { id: 'e1' } as EventDetails, templateId: 'l1' },
  });
  wrapper.findComponent(QDialog).vm.show();
  await flushPromises();

  return wrapper;
}

/** The actions on offer for each listed field. */
function actions(wrapper: Awaited<ReturnType<typeof open>>, index: number) {
  const menu = wrapper.findAllComponents(ResponsiveMenu)[index];

  return (menu!.props('items') ?? []).filter((item) => !item.hidden);
}

const labels = (...args: Parameters<typeof actions>) =>
  actions(...args).map(({ label }) => label.replace(/.*\./, ''));

describe('InternalFieldsDialog', () => {
  let confirmed: ((payload?: unknown) => void) | undefined;

  beforeEach(() => {
    document.body.innerHTML = '';
    createEntry.mockReset().mockResolvedValue(field('bus'));
    updateEntry.mockReset().mockResolvedValue(undefined);
    updateList.mockReset().mockResolvedValue(undefined);
    settings.value = reactive({ sensitivityReviewPending: false });
    can.mockReset().mockReturnValue(true);
    confirmed = undefined;
    dialog.mockReset().mockReturnValue({
      onOk: (fn: typeof confirmed) => (confirmed = fn),
    });
    stores.fields = [field('used'), field('unused')];
    stores.templates = [list, generated];
    stores.registrations = [
      { id: 'r1', customData: { used: 'x' } },
    ] as unknown as Registration[];
  });

  it('offers to archive a field in use and to delete an unused one', async () => {
    const wrapper = await open();

    expect(labels(wrapper, 0)).toEqual(['edit', 'archive']);
    expect(labels(wrapper, 1)).toEqual(['edit', 'delete']);
    wrapper.unmount();
  });

  it('offers no deletion without the right to change values', async () => {
    can.mockImplementation((p: string) => p !== 'event.registrations.edit');
    const wrapper = await open();

    expect(labels(wrapper, 1)).toEqual(['edit', 'archive']);
    wrapper.unmount();
  });

  it('archives only once confirmed', async () => {
    const wrapper = await open();
    void actions(wrapper, 0)[1]!.onClick?.();

    expect(dialog.mock.calls[0]![0].componentProps.message).toBe(
      'internalFields.archive.lists internalFields.archive.kept',
    );
    expect(updateEntry).not.toHaveBeenCalled();
    confirmed!();
    expect(updateEntry).toHaveBeenCalledExactlyOnceWith('used', {
      archived: true,
    });
    wrapper.unmount();
  });

  it('adds the new field to the chosen list, after its columns', async () => {
    const wrapper = await open();
    document
      .querySelector('[data-test="internal-field-new"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));

    // Generated lists can't be edited, so they aren't offered.
    expect(dialog.mock.calls[0]![0].componentProps).toMatchObject({
      lists: [{ id: 'l1' }],
      defaultListId: 'l1',
    });
    confirmed!({ data: {}, listId: 'l1' });
    await flushPromises();

    expect(updateList).toHaveBeenCalledExactlyOnceWith(
      'l1',
      expect.objectContaining({
        columns: [
          ...list.columns,
          expect.objectContaining({ field: 'customData.bus' }),
        ],
      }),
    );
    wrapper.unmount();
  });

  it('leaves the lists alone when none was chosen', async () => {
    const wrapper = await open();
    document
      .querySelector('[data-test="internal-field-new"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    confirmed!({ data: {}, listId: null });
    await flushPromises();

    expect(updateList).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('asks for a review of taken-over fields until it is done', async () => {
    settings.value = reactive({ sensitivityReviewPending: true });
    const wrapper = await open();
    const note = () =>
      document.querySelector('[data-test="internal-fields-review"]');

    note()!
      .querySelector('button')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await flushPromises();

    expect(note()).toBeNull();
    wrapper.unmount();
  });
});
