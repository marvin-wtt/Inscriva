<template>
  <q-date
    :model-value="value"
    :aria-label="label"
    mask="YYYY-MM-DD"
    minimal
    flat
    @update:model-value="pick"
  >
    <m-btn
      v-if="modelValue != null"
      :label="t('internalFields.action.clear')"
      text
      class="full-width"
      @click="pick(null)"
    />
  </q-date>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const { modelValue } = defineProps<{ modelValue: unknown; label: string }>();

const emit = defineEmits<{
  'update:modelValue': [value: unknown];
  done: [];
}>();

const value = computed(() => modelValue as string | null);

const { t } = useI18n({ useScope: 'global' });

// Null too when the selected day is clicked again.
function pick(picked: string | null) {
  emit('update:modelValue', picked);
  emit('done');
}
</script>
