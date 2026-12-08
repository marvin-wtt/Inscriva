<template>
  <!-- The first step when receipts can be read: the receipt, then the form.
       No `capture` on the input, so the phone offers camera and files. -->
  <div
    class="capture-step column items-center text-center"
    data-test="expense-capture-step"
  >
    <div class="capture-icon rounded-full row items-center justify-center">
      <q-icon
        name="receipt_long"
        size="40px"
      />
    </div>
    <div class="text-subtitle1 text-weight-medium text-on-surface">
      {{ t('finance.capture.scanTitle') }}
    </div>
    <div class="text-body2 text-on-surface-variant">
      {{ t('finance.capture.scanHint') }}
    </div>
    <m-btn
      :label="t('finance.action.addReceipt')"
      icon="add_a_photo"
      color="primary"
      size="lg"
      class="full-width"
      data-test="expense-scan-add"
      @click="fileInput?.click()"
    />
    <m-btn
      :label="t('finance.action.enterManually')"
      color="primary"
      text
      class="full-width"
      data-test="expense-scan-skip"
      @click="emit('manual')"
    />
    <input
      ref="fileInput"
      type="file"
      accept="image/*,application/pdf"
      multiple
      hidden
      @change="onFilesPicked"
    />
  </div>
</template>

<script lang="ts" setup>
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import { useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';

const emit = defineEmits<{
  add: [files: File[]];
  manual: [];
}>();

const { t } = useI18n();
const fileInput = useTemplateRef<HTMLInputElement>('fileInput');

function onFilesPicked(event: Event) {
  const input = event.target as HTMLInputElement;
  const picked = Array.from(input.files ?? []);
  input.value = '';
  if (picked.length > 0) {
    emit('add', picked);
  }
}
</script>

<style scoped>
.capture-step {
  gap: 16px;
  padding: 32px 8px 16px;
}

.capture-icon {
  width: 80px;
  height: 80px;
  background: var(--md3-secondary-container);
  color: var(--md3-on-secondary-container);
}
</style>
