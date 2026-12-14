<template>
  <translated-input
    v-if="shown.location"
    v-model="location"
    :label="t('field.location')"
    :locales="locales"
    :autofocus="added === 'location'"
    data-test="program-item-location"
    hide-bottom-space
    default-untranslated
    clearable
    outlined
    rounded
  >
    <template #before>
      <q-icon name="place" />
    </template>
  </translated-input>

  <translated-input
    v-if="shown.description"
    v-model="description"
    :label="t('field.description')"
    :locales="locales"
    :autofocus="added === 'description'"
    data-test="program-item-description"
    hide-bottom-space
    default-untranslated
    autogrow
    clearable
    outlined
    rounded
  >
    <template #before>
      <q-icon name="description" />
    </template>
  </translated-input>

  <translated-input
    v-if="shown.notes"
    v-model="notes"
    :label="t('field.notes')"
    :locales="locales"
    :autofocus="added === 'notes'"
    data-test="program-item-notes"
    hide-bottom-space
    default-untranslated
    autogrow
    clearable
    outlined
    rounded
  >
    <template #before>
      <q-icon name="lock" />
    </template>
  </translated-input>

  <div
    v-if="hidden.length"
    class="row q-gutter-xs"
  >
    <q-chip
      v-for="field in hidden"
      :key="field"
      :label="t(`add.${field}`)"
      :data-test="`program-item-add-${field}`"
      icon="add"
      color="primary"
      clickable
      outline
      @click="add(field)"
    />
  </div>
</template>

<script lang="ts" setup>
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Translatable } from '@inscriva/common/entities';
import TranslatedInput from '@/components/common/inputs/TranslatedInput.vue';

type Field = 'location' | 'description' | 'notes';
type Text = Translatable | null | undefined;

const { locales = [] } = defineProps<{
  locales?: string[];
}>();

const location = defineModel<Text>('location');
const description = defineModel<Text>('description');
const notes = defineModel<Text>('notes');

const { t } = useI18n();

// A field with text shows from the start; an empty one waits to be added, so
// the dialog only grows by what the manager uses. Cleared, it stays put.
const shown = reactive<Record<Field, boolean>>({
  location: !!location.value,
  description: !!description.value,
  notes: !!notes.value,
});

const FIELDS: Field[] = ['location', 'description', 'notes'];
const hidden = computed(() => FIELDS.filter((field) => !shown[field]));

const added = ref<Field>();

function add(field: Field) {
  added.value = field;
  shown[field] = true;
}
</script>

<i18n lang="yaml" locale="en">
field:
  location: 'Location'
  description: 'Description'
  notes: 'Internal notes (team only)'
add:
  location: 'Location'
  description: 'Description'
  notes: 'Internal notes'
</i18n>

<i18n lang="yaml" locale="de">
field:
  location: 'Ort'
  description: 'Beschreibung'
  notes: 'Interne Notizen (nur fürs Team)'
add:
  location: 'Ort'
  description: 'Beschreibung'
  notes: 'Interne Notizen'
</i18n>

<i18n lang="yaml" locale="fr">
field:
  location: 'Lieu'
  description: 'Description'
  notes: 'Notes internes (équipe uniquement)'
add:
  location: 'Lieu'
  description: 'Description'
  notes: 'Notes internes'
</i18n>

<i18n lang="yaml" locale="pl">
field:
  location: 'Lokalizacja'
  description: 'Opis'
  notes: 'Notatki wewnętrzne (tylko dla zespołu)'
add:
  location: 'Lokalizacja'
  description: 'Opis'
  notes: 'Notatki wewnętrzne'
</i18n>

<i18n lang="yaml" locale="cs">
field:
  location: 'Místo'
  description: 'Popis'
  notes: 'Interní poznámky (jen pro tým)'
add:
  location: 'Místo'
  description: 'Popis'
  notes: 'Interní poznámky'
</i18n>
