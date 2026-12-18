<template>
  {{ address }}
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { TableCellProps } from '@/components/event/table/tableCells/TableCellProps';
import { useI18n } from 'vue-i18n';
import { formatAddress } from '@/utils/formatAddress';
import { countryName } from '@/utils/countries';

const { locale } = useI18n();

const { props: cellProps } = defineProps<TableCellProps>();

const address = computed<string>(() => {
  return formatAddress(cellProps.value, (country) =>
    countryName(country, locale.value),
  );
});
</script>

<style scoped></style>
