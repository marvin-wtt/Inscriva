import { beforeEach, describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import ProgramItemTextFields from '@/components/event/programPlanner/dialogs/ProgramItemTextFields.vue';

installQuasarPlugin();

beforeEach(() => {
  setActivePinia(createPinia());
});

const field = (name: string) => `[data-test="program-item-${name}"]`;
const addChip = (name: string) => `[data-test="program-item-add-${name}"]`;

describe('ProgramItemTextFields', () => {
  it('shows only the fields with text, offering the others', () => {
    const wrapper = mount(ProgramItemTextFields, {
      props: { notes: { default: 'Booking code' } },
    });

    expect(wrapper.find(field('notes')).exists()).toBe(true);
    expect(wrapper.find(field('location')).exists()).toBe(false);
    expect(wrapper.find(field('description')).exists()).toBe(false);
    expect(wrapper.find(addChip('notes')).exists()).toBe(false);
    expect(wrapper.find(addChip('location')).exists()).toBe(true);
  });

  it('adds a field when its chip is clicked', async () => {
    const wrapper = mount(ProgramItemTextFields);

    await wrapper.find(addChip('description')).trigger('click');

    expect(wrapper.find(field('description')).exists()).toBe(true);
    expect(wrapper.find(addChip('description')).exists()).toBe(false);
  });

  it('keeps a field whose text is cleared', async () => {
    const wrapper = mount(ProgramItemTextFields, {
      props: { location: { default: 'Lake' } },
    });

    await wrapper.setProps({ location: null });

    expect(wrapper.find(field('location')).exists()).toBe(true);
  });
});
