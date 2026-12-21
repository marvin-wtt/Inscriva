<template>
  <q-card
    flat
    class="noticeboard-card"
    data-test="noticeboard-card"
  >
    <q-card-section>
      <dashboard-card-header
        icon="push_pin"
        tone="secondary"
        :title="t('title')"
        :action="
          canCreate
            ? {
                label: t('action.add'),
                icon: 'add',
                dataTest: 'noticeboard-add',
              }
            : undefined
        "
        @action="showForm()"
      >
        <template #caption>
          <q-skeleton
            v-if="loading"
            type="text"
            width="40%"
          />
          <template v-else-if="notes.length === 0">{{ t('empty') }}</template>
          <template v-else>{{ t('summary', notes.length) }}</template>
        </template>
      </dashboard-card-header>
    </q-card-section>

    <q-card-section
      v-if="!loading && groupFilters.length > 0"
      class="filter-section row no-wrap"
    >
      <filter-chip
        v-for="filter in groupFilters"
        :key="filter.value ?? 'all'"
        :active="selectedGroup === filter.value"
        :icon="selectedGroup === filter.value ? 'check' : undefined"
        clickable
        @click="selectedGroup = filter.value"
      >
        <country-icon
          v-if="filter.value"
          :country="filter.value"
          class="filter-flag"
        />
        {{ filter.label }}
      </filter-chip>
    </q-card-section>

    <div
      v-if="loading"
      class="note-list column"
    >
      <q-skeleton
        v-for="index in 2"
        :key="index"
        height="56px"
      />
    </div>
    <div
      v-else-if="visibleNotes.length > 0"
      class="note-list column"
    >
      <noticeboard-note
        v-for="note in visibleNotes"
        :key="note.id"
        :open="isOpen(note)"
        :note
        :phone-country="note.group ?? groups[0]"
        :show-group="groups.length > 1"
        :can-edit="canEdit"
        :can-delete="canDelete"
        @update:open="toggleNote(note)"
        @edit="showForm(note)"
        @pin="togglePin(note)"
        @delete="showDelete(note)"
      />
    </div>
  </q-card>
</template>

<script lang="ts" setup>
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import type { EventNote } from '@inscriva/common/entities';
import DashboardCardHeader from '@/components/event/dashboard/DashboardCardHeader.vue';
import ConfirmDialog from '@/components/common/dialogs/ConfirmDialog.vue';
import EventNoteFormDialog from '@/components/event/noticeboard/EventNoteFormDialog.vue';
import NoticeboardNote from '@/components/event/noticeboard/NoticeboardNote.vue';
import FilterChip from '@/components/common/FilterChip.vue';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import { useEventNoteStore } from '@/stores/event-note-store';
import { usePermissions } from '@/composables/permissions';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { countryName } from '@/utils/countries';

// Practical information for the team on site: emergency numbers, addresses,
// links. Pinned notes lead and open expanded.
const {
  loading = false,
  groups,
  locales,
} = defineProps<{
  loading?: boolean;
  groups: string[];
  locales: string[];
}>();

const { t, locale } = useI18n();
const quasar = useQuasar();
const noteStore = useEventNoteStore();
const { can } = usePermissions();
const { to } = useObjectTranslation();

const canCreate = computed<boolean>(() => can('event.notes.create'));
const canEdit = computed<boolean>(() => can('event.notes.edit'));
const canDelete = computed<boolean>(() => can('event.notes.delete'));

// Pinned first, as the server sends them; kept so after a pin toggled here.
const notes = computed<EventNote[]>(() =>
  [...(noteStore.data ?? [])].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned),
  ),
);

// Notes opened or closed against their default: pinned ones start open.
const toggled = reactive(new Set<string>());

function isOpen(note: EventNote): boolean {
  return note.pinned !== toggled.has(note.id);
}

function toggleNote(note: EventNote) {
  if (!toggled.delete(note.id)) {
    toggled.add(note.id);
  }
}

// Null shows every note; a group shows its own and those for everyone.
const selectedGroup = ref<string | null>(null);

const groupFilters = computed<{ label: string; value: string | null }[]>(() => {
  const used = groups.filter((group) =>
    notes.value.some((note) => note.group === group),
  );
  if (used.length === 0) {
    return [];
  }
  return [
    { label: t('filter.all'), value: null },
    ...used.map((group) => ({
      label: countryName(group, locale.value),
      value: group,
    })),
  ];
});

const visibleNotes = computed<EventNote[]>(() =>
  notes.value.filter(
    (note) =>
      selectedGroup.value === null ||
      note.group === null ||
      note.group === selectedGroup.value,
  ),
);

function showForm(note?: EventNote) {
  quasar.dialog({
    component: EventNoteFormDialog,
    componentProps: { note, groups, locales },
  });
}

function togglePin(note: EventNote) {
  void noteStore.updateData(note.id, { pinned: !note.pinned });
}

function showDelete(note: EventNote) {
  quasar
    .dialog({
      component: ConfirmDialog,
      componentProps: {
        title: t('delete.title'),
        message: t('delete.message', { title: to(note.title) }),
        okLabel: t('delete.ok'),
        color: 'negative',
      },
    })
    .onOk(() => {
      void noteStore.deleteData(note.id);
    });
}
</script>

<style scoped>
.noticeboard-card {
  border-radius: 28px;
  background: var(--md3-surface-container);
}

.filter-section {
  gap: 8px;
  padding-top: 0;
  overflow-x: auto;
  scrollbar-width: none;
}

.filter-flag {
  width: 18px;
  margin-right: 6px;
  border-radius: 2px;
}

/* Single-line, so a note is as wide as the card: Quasar's wrapping .column
   sizes a line to its widest item, and a long unbroken preview (a URL)
   pushed the note past the card's edge. */
.note-list {
  flex-wrap: nowrap;
  gap: 2px;
  padding: 0 12px 12px;
}

/* A connected list: large outer corners, small ones between the notes. */
.note-list > * {
  border-radius: 4px;
}

.note-list > :first-child {
  border-top-left-radius: 20px;
  border-top-right-radius: 20px;
}

.note-list > :last-child {
  border-bottom-left-radius: 20px;
  border-bottom-right-radius: 20px;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Noticeboard'
empty: 'Emergency numbers, addresses and links for the team'
summary: '{n} note | {n} notes'
filter:
  all: 'All'
action:
  add: 'Add'
delete:
  title: 'Delete note'
  message: 'Delete "{title}" from the noticeboard?'
  ok: 'Delete'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Pinnwand'
empty: 'Notfallnummern, Adressen und Links für das Team'
summary: '{n} Notiz | {n} Notizen'
filter:
  all: 'Alle'
action:
  add: 'Hinzufügen'
delete:
  title: 'Notiz löschen'
  message: '„{title}“ von der Pinnwand löschen?'
  ok: 'Löschen'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Tableau d’affichage'
empty: "Numéros d'urgence, adresses et liens pour l'équipe"
summary: '{n} note | {n} notes'
filter:
  all: 'Tous'
action:
  add: 'Ajouter'
delete:
  title: 'Supprimer la note'
  message: 'Supprimer « {title} » du tableau d’affichage ?'
  ok: 'Supprimer'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Tablica ogłoszeń'
empty: 'Numery alarmowe, adresy i linki dla zespołu'
summary: 'Notatki: {n}'
filter:
  all: 'Wszystkie'
action:
  add: 'Dodaj'
delete:
  title: 'Usuń notatkę'
  message: 'Usunąć „{title}” z tablicy ogłoszeń?'
  ok: 'Usuń'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Nástěnka'
empty: 'Nouzová čísla, adresy a odkazy pro tým'
summary: 'Poznámky: {n}'
filter:
  all: 'Vše'
action:
  add: 'Přidat'
delete:
  title: 'Smazat poznámku'
  message: 'Smazat „{title}“ z nástěnky?'
  ok: 'Smazat'
</i18n>
