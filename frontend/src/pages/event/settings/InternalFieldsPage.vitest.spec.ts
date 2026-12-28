import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { reactive, ref } from 'vue';
import { Dialog } from 'quasar';
import type * as Quasar from 'quasar';
import type {
  InternalField,
  Registration,
  TableTemplate,
} from '@inscriva/common/entities';
import ResponsiveMenu from '@/components/common/ResponsiveMenu.vue';
import InternalFieldsPage from './InternalFieldsPage.vue';

installQuasarPlugin({ plugins: { Dialog } });

const can = vi.hoisted(() => vi.fn());
const dialog = vi.hoisted(() => vi.fn());
const review = vi.hoisted(() => ({ value: {} }));
const stores = vi.hoisted(() => ({
  fields: [] as InternalField[],
  templates: [] as TableTemplate[],
  registrations: [] as Registration[] | undefined,
}));
const createEntry = vi.hoisted(() => vi.fn());
const updateEntry = vi.hoisted(() => vi.fn());
const fetchRegistrations = vi.hoisted(() => vi.fn());

vi.mock('@/stores/internal-field-store', () => ({
  useInternalFieldStore: () =>
    reactive({
      data: ref(stores.fields),
      error: ref(null),
      fetchData: vi.fn(),
      createEntry,
      updateEntry,
    }),
}));
vi.mock('@/stores/template-store', () => ({
  useTemplateStore: () =>
    reactive({ data: ref(stores.templates), fetchData: vi.fn() }),
}));
vi.mock('@/stores/registration-store', () => ({
  useRegistrationsStore: () =>
    reactive({
      data: ref(stores.registrations),
      error: ref(null),
      fetchData: fetchRegistrations,
    }),
}));
vi.mock('@/stores/event-details-store', () => ({
  useEventDetailsStore: () =>
    reactive({ data: ref({ id: 'e1' }), error: ref(null), fetchData: vi.fn() }),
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
vi.mock('@/stores/internal-field-review-store', () => ({
  useInternalFieldReviewStore: () => review.value,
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

async function open() {
  const wrapper = mount(InternalFieldsPage);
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

describe('InternalFieldsPage', () => {
  let confirmed: ((payload?: unknown) => void) | undefined;

  beforeEach(() => {
    createEntry.mockReset().mockResolvedValue(field('bus'));
    fetchRegistrations.mockReset();
    updateEntry.mockReset().mockResolvedValue(undefined);
    review.value = { isPending: false };
    can.mockReset().mockReturnValue(true);
    confirmed = undefined;
    dialog.mockReset().mockReturnValue({
      onOk: (fn: typeof confirmed) => (confirmed = fn),
    });
    stores.fields = [field('used'), field('unused')];
    stores.templates = [list];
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

  it('counts a field as used without access to registrations', async () => {
    can.mockImplementation((p: string) => p === 'event.edit');
    stores.registrations = undefined;
    const wrapper = await open();

    expect(fetchRegistrations).not.toHaveBeenCalled();
    expect(labels(wrapper, 1)).toEqual(['edit', 'archive']);
    void actions(wrapper, 1)[0]!.onClick?.();
    expect(dialog.mock.calls[0]![0].componentProps).toMatchObject({
      event: { id: 'e1' },
      used: true,
    });
    wrapper.unmount();
  });

  it('loads the registrations once the permissions arrive', async () => {
    const permitted = ref(false);
    can.mockImplementation(() => permitted.value);
    const wrapper = await open();
    expect(fetchRegistrations).not.toHaveBeenCalled();

    permitted.value = true;
    await flushPromises();

    expect(fetchRegistrations).toHaveBeenCalledOnce();
    expect(labels(wrapper, 1)).toEqual(['edit', 'delete']);
    wrapper.unmount();
  });

  it('waits for the registrations before offering anything', async () => {
    stores.registrations = undefined;
    const wrapper = await open();

    expect(fetchRegistrations).toHaveBeenCalled();
    expect(wrapper.findAllComponents(ResponsiveMenu)).toHaveLength(0);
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

  it('creates a field', async () => {
    const wrapper = await open();
    await wrapper.get('[data-test="internal-field-new"]').trigger('click');
    confirmed!({ type: 'TEXT' });

    expect(createEntry).toHaveBeenCalledExactlyOnceWith({ type: 'TEXT' });
    wrapper.unmount();
  });

  it('asks for a review of taken-over fields until it is done', async () => {
    const state = reactive({
      isPending: true,
      complete: () => (state.isPending = false),
    });
    review.value = state;
    const wrapper = await open();
    const note = () => wrapper.find('[data-test="internal-fields-review"]');

    await note().get('button').trigger('click');

    expect(note().exists()).toBe(false);
    wrapper.unmount();
  });
});
