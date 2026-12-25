<template>
  <q-list :aria-label="label">
    <q-item
      v-for="option in field.options ?? []"
      :key="option.value"
      clickable
      :active="option.value === modelValue"
      data-test="internal-choice-option"
      @click="pick(option.value)"
    >
      <q-item-section>{{ to(option.label) }}</q-item-section>
      <q-item-section
        v-if="option.value === modelValue"
        side
      >
        <q-icon
          name="check"
          color="primary"
          size="xs"
        />
      </q-item-section>
    </q-item>
    <template v-if="modelValue != null">
      <q-separator />
      <q-item
        clickable
        data-test="internal-choice-clear"
        @click="pick(null)"
      >
        <q-item-section>{{ t('internalFields.action.clear') }}</q-item-section>
      </q-item>
    </template>
  </q-list>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import type { InternalField } from '@inscriva/common/entities';
import { useObjectTranslation } from '@/composables/objectTranslation';

defineProps<{ modelValue: unknown; label: string; field: InternalField }>();

const emit = defineEmits<{
  'update:modelValue': [value: unknown];
  done: [];
}>();

const { t } = useI18n({ useScope: 'global' });
const { to } = useObjectTranslation();

function pick(value: string | null) {
  emit('update:modelValue', value);
  emit('done');
}
</script>
