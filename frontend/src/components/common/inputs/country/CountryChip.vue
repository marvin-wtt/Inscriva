<template>
  <q-chip
    :removable
    color="secondary-container"
    text-color="on-secondary-container"
    class="q-ma-none"
    dense
    @remove="emit('remove')"
  >
    <country-icon
      :country="code"
      class="q-mr-xs"
      alt=""
    />
    {{ countryName(code, locale) }}
  </q-chip>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import { countryName } from '@/utils/countries';

const { code, removable = false } = defineProps<{
  code: string;
  removable?: boolean;
}>();

const emit = defineEmits<{
  remove: [];
}>();

const { locale } = useI18n();
</script>
