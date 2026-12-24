import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, type Ref } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { Dialog, Notify } from 'quasar';
import type * as Quasar from 'quasar';
import type * as VueRouter from 'vue-router';
import type { FormJson } from '@inscriva/common/entities';
import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import FormEditPage from './FormEditPage.vue';

const notify = vi.hoisted(() => vi.fn());

installQuasarPlugin({ plugins: { Dialog, Notify } });

vi.mock('quasar', async (importOriginal) => {
  const original = await importOriginal<typeof Quasar>();
  return { ...original, useQuasar: () => ({ notify, dialog: vi.fn() }) };
});

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof VueRouter>()),
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/components/event/settings/form/FormEditor.vue', () => ({
  default: defineComponent({
    name: 'FormEditor',
    props: ['saveFormFunc'],
    template: '<div />',
  }),
}));

const form = (...names: string[]) =>
  ({
    elements: names.map((name) => ({ type: 'text', name })),
  }) as unknown as FormJson;

vi.mock('@/stores/event-details-store', async () => {
  const { defineStore } = await import('pinia');
  const { ref } = await import('vue');
  return {
    useEventDetailsStore: defineStore('event-details-test', () => {
      const data = ref({
        id: 'event-1',
        countries: ['de'],
        confirmationMode: 'AUTOMATIC',
        form: form('stop', 'other'),
      });
      return {
        data,
        isLoading: ref(false),
        error: ref(null),
        fetchData: () => Promise.resolve(),
        updateData: (update: object) => {
          data.value = { ...data.value, ...update };
          return Promise.resolve();
        },
      };
    }),
  };
});

vi.mock('@/stores/registration-store', () => ({
  useRegistrationsStore: () => ({
    data: [],
    isLoading: false,
    error: null,
    fetchData: () => Promise.resolve(),
  }),
}));

vi.mock('@/stores/event-files-store', () => ({
  useEventFilesStore: () => ({}),
}));

vi.mock('@/services/APIService', () => ({ useAPIService: () => ({}) }));

// Granted late, as when the profile loads after the page.
const { granted } = vi.hoisted(() => ({
  granted: { value: undefined as undefined | Ref<boolean> },
}));

vi.mock('@/composables/permissions', async () => {
  const { ref } = await import('vue');
  granted.value = ref(false);
  return { usePermissions: () => ({ can: () => granted.value?.value }) };
});

vi.mock('@/composables/resource', async () => {
  const { ref } = await import('vue');
  return {
    useRouteKey: () => () => 'event-1',
    useResource: () => {
      const data = ref<object[]>();
      return {
        data,
        isLoading: ref(false),
        load: () => {
          data.value = [
            {
              id: '1',
              trigger: 'registration_confirmed',
              group: 'de',
              subject: 'Hi',
              body: '{{ registration.data.stop }}',
            },
          ];
          return Promise.resolve();
        },
      };
    },
  };
});

describe('FormEditPage', () => {
  beforeEach(() => {
    notify.mockClear();
    granted.value!.value = false;
    setActivePinia(createPinia());
  });

  async function mountPage() {
    const wrapper = mount(FormEditPage);
    await flushPromises();
    granted.value!.value = true;
    await flushPromises();

    return wrapper
      .findComponent({ name: 'FormEditor' })
      .props('saveFormFunc') as (form: FormJson) => Promise<void>;
  }

  it('says it once when saves overlap', async () => {
    const save = await mountPage();

    await Promise.all([save(form('renamed')), save(form('renamed', 'more'))]);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('says once when a change breaks an email', async () => {
    const save = await mountPage();

    await save(form('stop'));
    expect(notify).not.toHaveBeenCalled();

    await save(form('renamed'));
    expect(notify).toHaveBeenCalledTimes(1);

    await save(form('renamed', 'more'));
    expect(notify).toHaveBeenCalledTimes(1);
  });
});
