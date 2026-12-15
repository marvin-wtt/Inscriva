<template>
  <!-- The language a printed document is written in. -->
  <q-select
    v-model="model"
    :options
    :label="t('label')"
    emit-value
    map-options
    outlined
    rounded
    hide-bottom-space
  >
    <template #prepend>
      <country-icon :locale="model" />
    </template>
    <template #option="{ opt, itemProps }">
      <q-item v-bind="itemProps">
        <q-item-section avatar>
          <country-icon :locale="opt.value" />
        </q-item-section>
        <q-item-section>{{ opt.label }}</q-item-section>
      </q-item>
    </template>
  </q-select>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import { useDocumentLocales } from '@/composables/documentLocale';

const model = defineModel<string>({ required: true });

const { t } = useI18n();
const { options } = useDocumentLocales();
</script>

<i18n lang="yaml" locale="en">
label: 'Document language'
</i18n>

<i18n lang="yaml" locale="de">
label: 'Sprache des Belegs'
</i18n>

<i18n lang="yaml" locale="fr">
label: 'Langue du document'
</i18n>

<i18n lang="yaml" locale="pl">
label: 'Język dokumentu'
</i18n>

<i18n lang="yaml" locale="cs">
label: 'Jazyk dokladu'
</i18n>
