<template>
  <!-- Full screen on phones: the keyboard leaves a dropdown no room. -->
  <q-dialog
    v-model="open"
    maximized
    transition-show="slide-up"
    transition-hide="slide-down"
  >
    <q-card class="picker column no-wrap">
      <m-toolbar class="q-px-sm">
        <m-btn
          v-close-popup
          dense
          text
          round
          icon="close"
          :aria-label="t('close')"
        />
        <q-toolbar-title class="text-subtitle1 text-weight-medium">
          {{ title }}
        </q-toolbar-title>
      </m-toolbar>

      <country-option-list
        class="col"
        :countries
        :selected
        :suggested
        :multiple
        autofocus
        @toggle="toggle"
      />

      <div
        v-if="multiple"
        class="picker__actions q-pa-md"
      >
        <m-btn
          v-close-popup
          :label="t('done', selected.length)"
          color="primary"
          rounded
          class="full-width"
          data-test="country-picker-done"
        />
      </div>
    </q-card>
  </q-dialog>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import CountryOptionList from '@/components/common/inputs/country/CountryOptionList.vue';

const {
  title,
  countries,
  suggested = [],
  multiple = false,
} = defineProps<{
  title: string;
  countries: readonly string[];
  suggested?: readonly (string | null | undefined)[];
  multiple?: boolean;
}>();

const open = defineModel<boolean>({ required: true });
const selected = defineModel<string[]>('selected', { required: true });

const { t } = useI18n();

// Several are picked on the spot; a single choice ends the dialog.
function toggle(code: string) {
  if (!multiple) {
    selected.value = [code];
    open.value = false;
    return;
  }

  selected.value = selected.value.includes(code)
    ? selected.value.filter((entry) => entry !== code)
    : [...selected.value, code];
}
</script>

<style scoped>
.picker__actions {
  padding-bottom: max(16px, env(safe-area-inset-bottom));
}
</style>

<i18n lang="yaml" locale="en">
close: 'Close'
done: 'Done | Done ({count}) | Done ({count})'
</i18n>

<i18n lang="yaml" locale="de">
close: 'Schließen'
done: 'Fertig | Fertig ({count}) | Fertig ({count})'
</i18n>

<i18n lang="yaml" locale="fr">
close: 'Fermer'
done: 'Terminé | Terminé ({count}) | Terminé ({count})'
</i18n>

<i18n lang="yaml" locale="pl">
close: 'Zamknij'
done: 'Gotowe | Gotowe ({count}) | Gotowe ({count})'
</i18n>

<i18n lang="yaml" locale="cs">
close: 'Zavřít'
done: 'Hotovo | Hotovo ({count}) | Hotovo ({count})'
</i18n>
