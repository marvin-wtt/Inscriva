<template>
  <div class="row items-center q-gutter-x-sm">
    <span class="text-caption text-on-surface-variant">
      {{ t('documents') }}
    </span>
    <m-btn
      v-for="document in documents"
      :key="document.id"
      :label="document.name"
      :href="api.getFileUrl(document.id)"
      target="_blank"
      rel="noopener"
      icon="description"
      color="primary"
      text
      no-caps
      size="sm"
      data-test="proof-record-document"
    />
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import type { ProofFile } from '@inscriva/common/entities';
import { useAPIService } from '@/services/APIService';

const { documents } = defineProps<{ documents: ProofFile[] }>();

const { t } = useI18n();
const api = useAPIService();
</script>

<i18n lang="yaml" locale="en">
documents: 'Document shown:'
</i18n>

<i18n lang="yaml" locale="de">
documents: 'Angezeigtes Dokument:'
</i18n>

<i18n lang="yaml" locale="fr">
documents: 'Document affiché :'
</i18n>

<i18n lang="yaml" locale="pl">
documents: 'Wyświetlony dokument:'
</i18n>

<i18n lang="yaml" locale="cs">
documents: 'Zobrazený dokument:'
</i18n>
