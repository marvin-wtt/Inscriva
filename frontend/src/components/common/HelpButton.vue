<template>
  <!-- A plain href: the docs are a separate site served at /docs, not a route. -->
  <m-btn
    :href="docsUrl()"
    target="_blank"
    rel="noopener"
    icon="help_outline"
    :aria-label="t('help')"
    round
    v-bind="
      floating
        ? { elevated: true }
        : { text: true, size: 'sm', class: 'help-button--quiet' }
    "
  >
    <q-tooltip
      anchor="center right"
      self="center left"
    >
      {{ t('help') }}
    </q-tooltip>
  </m-btn>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import { docsUrl } from '@/utils/docsUrl';

const { floating = false } = defineProps<{
  /** Elevated, for the floating controls that sit over page content. */
  floating?: boolean;
}>();

const { t } = useI18n();
</script>

<style scoped>
/* In the rail, help is a secondary utility: smaller and in the neutral
   on-surface-variant tone, so it doesn't compete with the profile avatar or
   read as a navigation destination. */
.help-button--quiet {
  color: var(--md3-on-surface-variant);
}
</style>

<i18n lang="yaml" locale="en">
help: 'Help'
</i18n>

<i18n lang="yaml" locale="de">
help: 'Hilfe'
</i18n>

<i18n lang="yaml" locale="fr">
help: 'Aide'
</i18n>

<i18n lang="yaml" locale="pl">
help: 'Pomoc'
</i18n>

<i18n lang="yaml" locale="cs">
help: 'Nápověda'
</i18n>
