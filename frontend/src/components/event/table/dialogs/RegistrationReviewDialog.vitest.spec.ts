import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import { describe, expect, it } from 'vitest';
import { Dialog, QCheckbox, QDialog } from 'quasar';
import { DOMWrapper, mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import type { Registration } from '@inscriva/common/entities';
import RegistrationReviewDialog from '@/components/event/table/dialogs/RegistrationReviewDialog.vue';

installQuasarPlugin({
  components: { QDialog },
  plugins: { Dialog },
});

const registration = {
  id: 'r1',
  status: 'PENDING',
  group: 'de',
  computedData: { firstName: 'Ann', lastName: 'Lee', role: 'participant' },
  proofRecords: { swim: { context: [], title: 'May Ann swim?', answer: [] } },
  displayedProofRecords: null,
} as unknown as Registration;

const flagged = {
  ...registration,
  displayedProofRecords: { swim: { context: [], title: 'May Ann dive?' } },
} as Registration;

async function createWrapper(
  props: { registration?: Registration; placesLeft?: number | null } = {},
) {
  const wrapper = mount(RegistrationReviewDialog, {
    props: {
      registration,
      placesLeft: 3,
      hasTemplate: { ACCEPTED: true, WAITLISTED: true },
      ...props,
    },
  });
  wrapper.findComponent(QDialog).vm.show();
  await nextTick();

  return wrapper;
}

const button = (status: 'accepted' | 'waitlisted') =>
  new DOMWrapper(document.body).find(`[data-test="review-${status}"]`);

const isPrimary = (status: 'accepted' | 'waitlisted') =>
  !button(status).classes().includes('q-btn--outline');

describe('RegistrationReviewDialog', () => {
  it('offers accepting first while places are left', async () => {
    await createWrapper({ placesLeft: 1 });

    expect(isPrimary('accepted')).toBe(true);
    expect(isPrimary('waitlisted')).toBe(false);
  });

  it('offers the waiting list first once the group is full', async () => {
    await createWrapper({ placesLeft: 0 });

    expect(isPrimary('waitlisted')).toBe(true);
    expect(isPrimary('accepted')).toBe(false);
  });

  it('accepts a flagged registration only once the proof is checked', async () => {
    const wrapper = await createWrapper({ registration: flagged });
    expect(button('accepted').attributes('disabled')).toBeDefined();

    wrapper.findComponent(QCheckbox).vm.$emit('update:modelValue', true);
    await nextTick();
    await button('accepted').trigger('click');

    expect(wrapper.emitted('ok')).toEqual([
      [
        {
          status: 'ACCEPTED',
          confirmProofMismatch: true,
          suppressMessage: false,
        },
      ],
    ]);
  });

  it('waitlists a flagged registration only once the proof is checked', async () => {
    const wrapper = await createWrapper({ registration: flagged });
    expect(button('waitlisted').attributes('disabled')).toBeDefined();

    wrapper.findComponent(QCheckbox).vm.$emit('update:modelValue', true);
    await nextTick();
    await button('waitlisted').trigger('click');

    expect(wrapper.emitted('ok')).toEqual([
      [
        {
          status: 'WAITLISTED',
          confirmProofMismatch: true,
          suppressMessage: false,
        },
      ],
    ]);
  });
});
