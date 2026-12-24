import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { Dialog, Notify, QDialog, QSelect } from 'quasar';
import type { EventDetails, InternalField } from '@inscriva/common/entities';
import InternalFieldEditDialog from './InternalFieldEditDialog.vue';
import TranslatedInput from '@/components/common/inputs/TranslatedInput.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';

installQuasarPlugin({ components: { QDialog }, plugins: { Dialog, Notify } });

const fetchEventNotice = vi.hoisted(() => vi.fn());

vi.mock('@/services/PrivacyNoticeService', () => ({
  usePrivacyNoticeService: () => ({ fetchEventNotice }),
}));
vi.mock('@/composables/objectTranslation', () => ({
  useObjectTranslation: () => ({ to: (value: unknown) => value }),
}));

const event = { id: 'e1', locales: ['en'] } as unknown as EventDetails;
const choice = {
  id: 'f1',
  key: 'bus',
  label: { default: 'Bus' },
  type: 'CHOICE',
  options: [
    { value: 'a', label: { default: 'A' } },
    { value: 'b', label: { default: 'B' } },
  ],
  privacyCategory: null,
  archivedAt: null,
} as unknown as InternalField;

async function open(props: object = {}) {
  const wrapper = mount(InternalFieldEditDialog, {
    props: { event, ...props },
    global: { stubs: { RouterLink: true } },
  });
  wrapper.findComponent(QDialog).vm.show();
  await flushPromises();

  return wrapper;
}

type Wrapper = Awaited<ReturnType<typeof open>>;

const has = (test: string) =>
  document.querySelector(`[data-test="${test}"]`) !== null;

async function submit(wrapper: Wrapper) {
  wrapper.findComponent(DialogCard).vm.$emit('submit');
  await flushPromises();

  return wrapper.emitted('ok')?.[0]?.[0];
}

async function click(test: string) {
  document
    .querySelector(`[data-test="${test}"]`)!
    .dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await flushPromises();
}

describe('InternalFieldEditDialog', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    setActivePinia(createPinia());
    fetchEventNotice.mockReset().mockResolvedValue({
      notice: { mode: 'builder', dataCategories: [] },
    });
  });

  it('creates a checkbox by default, in the preset list', async () => {
    const wrapper = await open({
      lists: [{ id: 'l1', title: 'Arrivals' }],
      defaultListId: 'l1',
    });
    wrapper
      .findComponent(TranslatedInput)
      .vm.$emit('update:modelValue', { default: 'Arrived' });

    expect(await submit(wrapper)).toEqual({
      data: {
        label: { default: 'Arrived' },
        type: 'CHECKBOX',
        options: null,
        privacyCategory: null,
      },
      listId: 'l1',
    });
    wrapper.unmount();
  });

  it('asks for no list without any on offer', async () => {
    const wrapper = await open();

    expect(has('internal-field-list')).toBe(false);
    wrapper.unmount();
  });

  it("keeps a used field's type and used options", async () => {
    const wrapper = await open({
      field: choice,
      used: true,
      usedOptions: ['a'],
    });

    expect(
      document.querySelectorAll('[role="radio"][aria-disabled="true"]').length,
    ).toBeGreaterThan(0);
    const removals = [
      ...document.querySelectorAll<HTMLButtonElement>(
        'button[aria-label="internalFields.form.removeOption"]',
      ),
    ].map((button) => button.disabled);
    expect(removals).toEqual([true, false]);
    wrapper.unmount();
  });

  it('sends new options without a value', async () => {
    const wrapper = await open({ field: choice });
    await click('internal-field-add-option');
    wrapper
      .findAllComponents(TranslatedInput)
      .at(-1)!
      .vm.$emit('update:modelValue', { default: 'C' });

    expect(await submit(wrapper)).toMatchObject({
      data: { options: [...choice.options!, { label: { default: 'C' } }] },
    });
    wrapper.unmount();
  });

  it('warns about a category the privacy notice leaves out', async () => {
    const wrapper = await open();
    expect(fetchEventNotice).not.toHaveBeenCalled();

    await click('internal-field-sensitive');
    expect(has('internal-field-undeclared')).toBe(false);
    wrapper.findComponent(QSelect).vm.$emit('update:modelValue', 'health');
    await flushPromises();

    expect(has('internal-field-undeclared')).toBe(true);
    wrapper.unmount();
  });

  it('claims nothing when the notice could not be loaded', async () => {
    fetchEventNotice.mockRejectedValue(new Error());
    const wrapper = await open({
      field: { ...choice, privacyCategory: 'health' },
    });

    expect(has('internal-field-undeclared')).toBe(false);
    wrapper.unmount();
  });

  it('asks before a used field stops being sensitive', async () => {
    const wrapper = await open({
      field: { ...choice, privacyCategory: 'health' },
      used: true,
    });
    await click('internal-field-sensitive');

    expect(await submit(wrapper)).toBeUndefined();
    expect(document.body.textContent).toContain('internalFields.untag.title');
    wrapper.unmount();
  });
});
