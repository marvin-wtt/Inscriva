import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { ref } from 'vue';
import { createPinia } from 'pinia';
import { Dialog } from 'quasar';
import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import MessageTemplateEditPage from './MessageTemplateEditPage.vue';

installQuasarPlugin({ plugins: { Dialog } });

const { event, templates } = vi.hoisted(() => {
  const template = (
    id: string,
    trigger: string,
    group: string,
    body: string,
    paused = false,
  ) => ({ id, trigger, group, subject: 'Hi', body, paused, attachments: null });

  return {
    event: {
      id: 'event-1',
      name: 'Event',
      countries: ['de', 'fr'],
      confirmationMode: 'AUTOMATIC',
      form: { elements: [{ type: 'text', name: 'stop' }] },
    },
    templates: [
      template(
        '1',
        'registration_confirmed',
        'de',
        '{{ registration.data.stop }}',
      ),
      template(
        '2',
        'registration_updated',
        'de',
        '{{ registration.data.gone }}',
      ),
      // Not listed without manual confirmation.
      template(
        '3',
        'registration_submitted',
        'fr',
        '{{ registration.data.gone }}',
      ),
      // Not sent while paused.
      template(
        '4',
        'registration_updated',
        'fr',
        '{{ registration.data.gone }}',
        true,
      ),
    ],
  };
});

vi.mock('@/stores/event-details-store', async () => {
  const { defineStore } = await import('pinia');
  const { ref: vueRef } = await import('vue');
  return {
    useEventDetailsStore: defineStore('event-details-test', () => ({
      data: vueRef(event),
      isLoading: vueRef(false),
      error: vueRef(null),
      fetchData: () => Promise.resolve(),
    })),
  };
});

vi.mock('@/composables/resource', () => ({
  useRouteKey: () => ref('event-1'),
  useResource: () => ({
    data: ref(templates),
    isLoading: ref(false),
    error: ref(null),
    load: () => Promise.resolve(),
    mutate: vi.fn(),
  }),
}));

vi.mock('@/composables/internalFields', () => ({
  useInternalFields: () => ref([]),
}));

vi.mock('@/composables/permissions', () => ({
  usePermissions: () => ({ can: () => true }),
}));

vi.mock('@/services/APIService', () => ({ useAPIService: () => ({}) }));

describe('MessageTemplateEditPage', () => {
  it('marks the emails and groups with broken references', () => {
    const wrapper = mount(MessageTemplateEditPage, {
      global: { plugins: [createPinia()] },
    });
    const has = (key: string) =>
      wrapper.find(`[data-test="template-issues-${key}"]`).exists();

    expect(has('registration_updated')).toBe(true);
    expect(has('registration_confirmed')).toBe(false);
    expect(has('de')).toBe(true);
    expect(has('fr')).toBe(false);
  });
});
