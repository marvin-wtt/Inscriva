<template>
  <!-- The language a printed document is written in. -->
  <detail-row
    icon="translate"
    :label="t('label')"
    :value="nameOf(modelValue)"
    data-test="document-locale"
  >
    <template
      v-if="editable"
      #side
    >
      <m-btn
        :label="t('change')"
        :loading
        color="primary"
        text
        rounded
        no-caps
        data-test="document-locale-change"
      >
        <q-menu
          auto-close
          class="rounded-lg"
        >
          <q-list>
            <q-item
              v-for="option in options"
              :key="option.value"
              :active="sameLanguage(option.value)"
              clickable
              @click="choose(option.value)"
            >
              <q-item-section avatar>
                <country-icon :locale="option.value" />
              </q-item-section>
              <q-item-section>{{ option.label }}</q-item-section>
            </q-item>
          </q-list>
        </q-menu>
      </m-btn>
    </template>
  </detail-row>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import DetailRow from '@/components/event/finances/DetailRow.vue';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import { useDocumentLocales } from '@/composables/documentLocale';

const {
  modelValue,
  editable = true,
  loading = false,
} = defineProps<{
  modelValue: string;
  editable?: boolean;
  loading?: boolean;
}>();

const emit = defineEmits<{ 'update:modelValue': [locale: string] }>();

const { t } = useI18n();
const { options, nameOf } = useDocumentLocales();

// A stored `de-DE` is the same language as the option `de`.
const sameLanguage = (locale: string) => modelValue.slice(0, 2) === locale;

function choose(locale: string) {
  if (!sameLanguage(locale)) {
    emit('update:modelValue', locale);
  }
}
</script>

<i18n lang="yaml" locale="en">
label: 'Document language'
change: 'Change'
</i18n>

<i18n lang="yaml" locale="de">
label: 'Sprache des Belegs'
change: 'Ändern'
</i18n>

<i18n lang="yaml" locale="fr">
label: 'Langue du document'
change: 'Modifier'
</i18n>

<i18n lang="yaml" locale="pl">
label: 'Język dokumentu'
change: 'Zmień'
</i18n>

<i18n lang="yaml" locale="cs">
label: 'Jazyk dokladu'
change: 'Změnit'
</i18n>
