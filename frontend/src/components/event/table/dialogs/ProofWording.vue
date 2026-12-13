<template>
  <div
    v-if="wording.context.length"
    class="text-caption text-on-surface-variant"
  >
    {{ wording.context.join(' · ') }}
  </div>
  <div class="text-subtitle2 proof-text">{{ wording.title }}</div>
  <div
    v-if="wording.description"
    class="text-body2 proof-text"
  >
    {{ wording.description }}
  </div>
  <div
    v-if="wording.choices?.length"
    class="text-caption text-on-surface-variant q-mt-xs"
  >
    {{ t('choices', { choices: wording.choices.join(' · ') }) }}
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import type { ProofWording } from '@inscriva/common/entities';

defineProps<{ wording: ProofWording }>();

const { t } = useI18n();
</script>

<style scoped>
.proof-text {
  white-space: pre-line;
  overflow-wrap: anywhere;
}
</style>

<i18n lang="yaml" locale="en">
choices: 'Options: {choices}'
</i18n>

<i18n lang="yaml" locale="de">
choices: 'Optionen: {choices}'
</i18n>

<i18n lang="yaml" locale="fr">
choices: 'Options : {choices}'
</i18n>

<i18n lang="yaml" locale="pl">
choices: 'Opcje: {choices}'
</i18n>

<i18n lang="yaml" locale="cs">
choices: 'Možnosti: {choices}'
</i18n>
