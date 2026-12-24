<template>
  <q-input
    :model-value="value"
    :aria-label="label"
    type="textarea"
    autogrow
    autofocus
    dense
    outlined
    hide-bottom-space
    @update:model-value="onInput"
    @keydown.enter.exact.prevent="emit('done')"
    @keydown.esc="emit('cancel')"
  >
    <template
      v-if="$slots.append"
      #append
    >
      <slot name="append" />
    </template>
  </q-input>
</template>

<script lang="ts" setup>
import { computed } from 'vue';

const { modelValue } = defineProps<{ modelValue: unknown; label: string }>();

const emit = defineEmits<{
  'update:modelValue': [value: unknown];
  done: [];
  cancel: [];
}>();

const value = computed(() => modelValue as string | number | null);

function onInput(typed: string | number | null) {
  const empty = typed === null || String(typed).trim() === '';
  emit('update:modelValue', empty ? null : String(typed));
}
</script>
