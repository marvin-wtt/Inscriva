<template>
  <q-select
    v-model="model"
    :options
    :label="label ?? t('finance.field.fund')"
    :option-label="(fund: FinanceFund) => to(fund.name)"
    option-value="id"
    emit-value
    map-options
    outlined
    rounded
    hide-bottom-space
  >
    <template #prepend>
      <q-icon name="account_balance" />
    </template>
  </q-select>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { storeToRefs } from 'pinia';
import type { FinanceFund } from '@inscriva/common/entities';
import { useFundStore } from '@/stores/fund-store';
import { useObjectTranslation } from '@/composables/objectTranslation';

const { label = undefined, keep = null } = defineProps<{
  label?: string | undefined;
  /** A fund archived since, kept selectable for the record already on it. */
  keep?: string | null;
}>();

const model = defineModel<string | null>({ required: true });

const { t } = useI18n();
const { to } = useObjectTranslation();
const { funds } = storeToRefs(useFundStore());

const options = computed(() =>
  (funds.value ?? []).filter(
    (fund) => fund.archivedAt === null || fund.id === keep,
  ),
);
</script>
