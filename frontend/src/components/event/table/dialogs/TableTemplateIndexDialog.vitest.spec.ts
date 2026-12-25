import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { reactive, ref } from 'vue';
import { Dialog, QBtn, QDialog } from 'quasar';
import type {
  EventDetails,
  InternalField,
  TableTemplate,
} from '@inscriva/common/entities';
import TableTemplateIndexDialog from './TableTemplateIndexDialog.vue';

installQuasarPlugin({ components: { QDialog }, plugins: { Dialog } });

const can = vi.hoisted(() => vi.fn());
const review = reactive({ isPending: false });
const fields = ref<InternalField[]>([]);

vi.mock('@/stores/internal-field-store', () => ({
  useInternalFieldStore: () => reactive({ data: fields }),
}));
vi.mock('@/stores/internal-field-review-store', () => ({
  useInternalFieldReviewStore: () => review,
}));
vi.mock('@/composables/permissions', () => ({
  usePermissions: () => ({ can }),
}));
vi.mock('@/composables/objectTranslation', () => ({
  useObjectTranslation: () => ({ to: (value: unknown) => value }),
}));

const field = (key: string) =>
  ({ id: key, key, label: key, type: 'TEXT' }) as unknown as InternalField;
const column = (name: string) => ({
  name,
  label: name,
  field: `customData.${name}`,
});

async function open() {
  const wrapper = mount(TableTemplateIndexDialog, {
    props: {
      event: { id: 'e1', form: {} } as unknown as EventDetails,
      templates: [
        {
          id: 'l1',
          title: 'Arrivals',
          order: 0,
          sortBy: 'arrived',
          columns: [column('arrived'), column('bus')],
        },
      ] as unknown as TableTemplate[],
      showPlainTemplate: false,
    },
  });
  wrapper.findComponent(QDialog).vm.show();
  await flushPromises();

  return wrapper;
}

async function openMenu() {
  document
    .querySelector('[data-test="table-templates-menu"]')!
    .dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await flushPromises();
}

const entry = () =>
  document.querySelector('[data-test="internal-fields-open"]');

describe('TableTemplateIndexDialog', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    setActivePinia(createPinia());
    can.mockReset().mockReturnValue(true);
    review.isPending = false;
    fields.value = [field('arrived'), field('bus')];
  });

  it('offers the internal fields to those who may edit the event', async () => {
    const wrapper = await open();
    await openMenu();
    expect(entry()).not.toBeNull();
    wrapper.unmount();
  });

  it('hides the internal fields from everyone else', async () => {
    can.mockImplementation((permission: string) => permission !== 'event.edit');
    const wrapper = await open();
    await openMenu();
    expect(
      document.querySelector('[data-test="show-plain-template"]'),
    ).not.toBeNull();
    expect(entry()).toBeNull();
    wrapper.unmount();
  });

  it('points to the fields while they wait for a check', async () => {
    const badge = () =>
      document.querySelector('[data-test="internal-fields-review-badge"]');
    const wrapper = await open();
    expect(badge()).toBeNull();

    review.isPending = true;
    await flushPromises();
    expect(badge()).not.toBeNull();
    wrapper.unmount();
  });

  it('does not bring back the column of a field deleted meanwhile', async () => {
    const wrapper = await open();
    fields.value = [field('bus')];
    await flushPromises();

    wrapper.findAllComponents(QBtn).at(-1)!.vm.$emit('click');

    expect(wrapper.emitted('ok')![0]![0]).toMatchObject({
      templates: [{ sortBy: null, columns: [{ name: 'bus' }] }],
    });
    wrapper.unmount();
  });

  it('stops warning in an open table once the missing field exists', async () => {
    fields.value = [field('bus')];
    const wrapper = await open();
    const list = wrapper.findComponent({ name: 'SortableList' });
    list.vm.$emit('edit', (list.props('modelValue') as unknown[])[0]);
    await flushPromises();
    const warnings = () =>
      document.querySelectorAll('[data-test^="column-issue"]').length;
    expect(warnings()).toBeGreaterThan(0);

    fields.value = [field('arrived'), field('bus')];
    await flushPromises();

    expect(warnings()).toBe(0);
    wrapper.unmount();
  });
});
