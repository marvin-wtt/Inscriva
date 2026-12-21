<template>
  <!-- Loading is handled with skeleton loading -->
  <page-state-handler
    padding
    :error
    class="row justify-center"
  >
    <div class="event-mgmt col-12 col-md-11 col-lg-10 col-xl-8 column no-wrap">
      <page-header
        class="event-mgmt__header"
        :title="t('title')"
        :subtitle="quasar.screen.xs ? undefined : t('subtitle')"
        :inline-actions="quasar.screen.xs"
      >
        <template #actions>
          <q-btn
            :label="quasar.screen.gt.xs ? t('action.create') : ''"
            :aria-label="t('action.create')"
            color="primary"
            icon="add"
            unelevated
            no-caps
            :round="quasar.screen.lt.sm"
            :rounded="quasar.screen.gt.xs"
            data-test="event-create"
            @click="onCreateEvent()"
          />
        </template>
      </page-header>

      <q-input
        v-if="showSearch"
        v-model="search"
        :placeholder="t('search.placeholder')"
        class="event-mgmt__search"
        outlined
        rounded
        dense
        clearable
        debounce="150"
        data-test="event-search"
      >
        <template #prepend>
          <q-icon name="search" />
        </template>
      </q-input>

      <!-- Loading -->
      <div
        v-if="loading"
        class="results-grid"
      >
        <event-card-skeleton
          v-for="index in 6"
          :key="index"
        />
      </div>

      <!-- Empty: no events at all, or nothing matches the search -->
      <div
        v-else-if="noEvents || noMatches"
        class="event-mgmt__empty column items-center justify-center"
        data-test="event-empty"
      >
        <q-icon
          :name="noEvents ? 'cabin' : 'search_off'"
          size="64px"
          class="event-mgmt__empty-icon"
        />
        <div class="text-h6 q-mt-md text-center">
          {{ noEvents ? t('empty.title') : t('noMatches.title') }}
        </div>
        <div class="event-mgmt__subtitle text-body2 q-mt-xs text-center">
          {{ noEvents ? t('empty.message') : t('noMatches.message') }}
        </div>
        <q-btn
          v-if="noEvents"
          :label="t('action.create')"
          color="primary"
          icon="add"
          class="q-mt-lg"
          unelevated
          no-caps
          rounded
          @click="onCreateEvent()"
        />
      </div>

      <template v-else>
        <event-card-section
          v-for="group in groups"
          :key="group.key"
          :header="group.header"
          :icon="group.icon"
          :events="group.events"
        />

        <div
          v-if="allArchived"
          class="event-mgmt__all-archived row items-center no-wrap q-gutter-x-md"
          data-test="event-all-archived"
        >
          <q-icon
            name="inventory_2"
            size="32px"
            class="event-mgmt__empty-icon"
          />
          <div class="col">
            <div class="text-subtitle1 text-weight-medium">
              {{ t('allArchived.title') }}
            </div>
            <div class="event-mgmt__subtitle text-body2">
              {{ t('allArchived.message') }}
            </div>
          </div>
        </div>

        <!-- Archive: collapsed below everything active, by year -->
        <section
          v-if="archivedEvents.length > 0"
          class="event-mgmt__archive"
          data-test="event-archive"
        >
          <!-- A search always shows its archived matches: no toggle then -->
          <component
            :is="searching ? 'div' : QBtn"
            v-bind="searching ? {} : archiveToggleProps"
            class="event-mgmt__archive-toggle"
            data-test="event-archive-toggle"
            @click="toggleArchive()"
          >
            <div class="row items-center no-wrap q-gutter-x-sm">
              <q-icon
                name="inventory_2"
                size="20px"
                class="event-mgmt__archive-icon"
              />
              <div class="text-subtitle1 text-weight-medium">
                {{ t('view.archived') }}
              </div>
              <q-badge
                rounded
                class="event-mgmt__count"
                :label="archivedEvents.length"
              />
              <q-icon
                v-if="!searching"
                name="expand_more"
                size="20px"
                class="event-mgmt__chevron"
                :class="{ 'event-mgmt__chevron--open': archiveExpanded }"
              />
            </div>
          </component>

          <template v-if="archiveExpanded">
            <div class="event-mgmt__subtitle text-body2 q-mt-xs">
              {{ t('group.archivedHint') }}
            </div>
            <event-card-section
              v-for="year in archivedByYear"
              :key="year.year"
              :header="year.year"
              :events="year.events"
              data-test="event-archive-year"
            />
          </template>
        </section>
      </template>
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import PageHeader from '@/components/common/PageHeader.vue';
import { useI18n } from 'vue-i18n';
import { computed, ref } from 'vue';
import type { Event } from '@inscriva/common/entities';
import { useAssignedEventsStore } from '@/stores/assigned-events-store';
import { storeToRefs } from 'pinia';
import EventCardSection from '@/components/event/index/EventCardSection.vue';
import EventCardSkeleton from '@/components/event/index/EventCardSkeleton.vue';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import { isEventArchived, phaseOf, type EventPhase } from '@/utils/eventPhase';
import { QBtn, useQuasar } from 'quasar';
import { useRoute, useRouter } from 'vue-router';
import { eventMatches } from '@/utils/eventSearch';
import { useCreateEventFlow } from '@/composables/createEventFlow';

const { t } = useI18n();
const quasar = useQuasar();
const route = useRoute();
const router = useRouter();
const assignedEventsStore = useAssignedEventsStore();
const { createEvent } = useCreateEventFlow();

const {
  data: events,
  isLoading: loading,
  error,
} = storeToRefs(assignedEventsStore);

// Started during setup, not awaited: the stores flag themselves loading before
// the first render, so the page renders its skeletons instead of an idle frame.
void assignedEventsStore.fetchData();

interface Group {
  key: EventPhase;
  header: string;
  icon: string;
  events: Event[];
}

// Below this, the whole list fits on a screen or two.
const SEARCH_THRESHOLD = 8;

const allEvents = computed<Event[]>(() => events.value ?? []);
const showSearch = computed<boolean>(
  () => allEvents.value.length > SEARCH_THRESHOLD,
);

const search = ref<string | null>('');
const searching = computed<boolean>(
  () => showSearch.value && !!search.value?.trim(),
);
const visibleEvents = computed<Event[]>(() =>
  searching.value
    ? allEvents.value.filter((event) => eventMatches(event, search.value ?? ''))
    : allEvents.value,
);

const groups = computed<Group[]>(() => {
  const active = visibleEvents.value.filter((event) => !isEventArchived(event));

  const ongoing = active
    .filter((event) => phaseOf(event) === 'ongoing')
    .toSorted(byStartAsc);
  const upcoming = active
    .filter((event) => phaseOf(event) === 'upcoming')
    .toSorted(byStartAsc);
  const ended = active
    .filter((event) => phaseOf(event) === 'ended')
    .toSorted(byStartDesc);

  return [
    {
      key: 'ongoing' as const,
      header: t('group.ongoing'),
      icon: 'play_circle',
      events: ongoing,
    },
    {
      key: 'upcoming' as const,
      header: t('group.upcoming'),
      icon: 'event',
      events: upcoming,
    },
    {
      key: 'ended' as const,
      header: t('group.ended'),
      icon: 'schedule',
      events: ended,
    },
  ].filter((group) => group.events.length > 0);
});

const archivedEvents = computed<Event[]>(() =>
  visibleEvents.value.filter(isEventArchived).toSorted(byStartDesc),
);

// `startAt` is a naive local datetime, so its first four characters are the year.
const archivedByYear = computed<{ year: string; events: Event[] }[]>(() => {
  const years = Map.groupBy(archivedEvents.value, (event) =>
    event.startAt.slice(0, 4),
  );
  return [...years].map(([year, events]) => ({ year, events }));
});

const noEvents = computed<boolean>(() => allEvents.value.length === 0);
const noMatches = computed<boolean>(
  () => searching.value && visibleEvents.value.length === 0,
);
const allArchived = computed<boolean>(
  () => !searching.value && groups.value.length === 0,
);

// In the URL, so coming back from an archived event finds the archive open.
// Only the user's choice is stored; with no active events it opens by itself.
const archiveChoice = computed<boolean | undefined>(() => {
  const value = route.query.archive;
  return value === '1' ? true : value === '0' ? false : undefined;
});
const archiveExpanded = computed<boolean>(
  () => searching.value || (archiveChoice.value ?? allArchived.value),
);

const archiveToggleProps = computed(() => ({
  flat: true,
  noCaps: true,
  rounded: true,
  align: 'left' as const,
  ariaExpanded: archiveExpanded.value,
}));

function toggleArchive() {
  if (searching.value) {
    return;
  }
  void router.replace({
    query: { ...route.query, archive: archiveExpanded.value ? '0' : '1' },
  });
}

function byStartAsc(a: Event, b: Event) {
  return new Date(a.startAt).getTime() - new Date(b.startAt).getTime();
}

function byStartDesc(a: Event, b: Event) {
  return new Date(b.startAt).getTime() - new Date(a.startAt).getTime();
}

function onCreateEvent() {
  void createEvent();
}
</script>

<style scoped>
.event-mgmt {
  min-width: 0;
}

/* Clear the floating toolbar so the title isn't crowded against it */
.event-mgmt__header {
  margin-top: 1rem;
}

/* The search and section headers below are bare too: share their left edge */
.event-mgmt .event-mgmt__header {
  padding-left: 0;
}

.event-mgmt__subtitle {
  color: var(--md3-on-surface-variant);
}

.event-mgmt__search {
  max-width: 360px;
  margin-top: 20px;
}

@media (max-width: 599.98px) {
  .event-mgmt__search {
    max-width: none;
    margin-top: 12px;
  }
}

.event-mgmt__archive {
  margin-top: 40px;
}

/* Lines the label up with the section headers above */
.event-mgmt__archive-toggle {
  margin-left: -12px;
  padding: 4px 12px;
}

.event-mgmt__archive-icon {
  color: var(--md3-on-surface-variant);
}

.event-mgmt__chevron {
  color: var(--md3-on-surface-variant);
  transition: transform 0.2s;
}

.event-mgmt__chevron--open {
  transform: rotate(180deg);
}

.event-mgmt__all-archived {
  margin-top: 28px;
  padding: 16px;
}

.event-mgmt__count {
  min-width: 20px;
  padding: 2px 8px;
  justify-content: center;

  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface-variant);

  font-size: 12px;
  font-weight: 600;
}

.results-grid {
  display: grid;
  /* As in EventCardSection, so the skeletons match the cards. Wide enough for
     a two-line title; `min()` keeps one full-width column on narrow phones. */
  grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr));
  gap: 16px;
  align-items: stretch;

  margin-top: 28px;
}

.event-mgmt__empty {
  padding: 64px 16px;
}

.event-mgmt__empty-icon {
  color: var(--md3-on-surface-variant);
  opacity: 0.6;
}
</style>

<i18n lang="yaml" locale="en">
title: 'My events'
subtitle: 'Manage registrations, rooms and program for the events you run.'
group:
  ongoing: 'Happening now'
  upcoming: 'Upcoming'
  ended: 'Ended'
  archivedHint: 'Archived for every manager of the event. Archiving only tidies this list — the event keeps working as before.'
view:
  archived: 'Archived'
action:
  create: 'Create event'
empty:
  title: 'No events yet'
  message: 'Create your first event to start managing registrations, rooms and program.'
allArchived:
  title: 'No active events'
  message: 'All your events are archived. Create a new one, or open a past one from the archive below.'
search:
  placeholder: 'Search events'
noMatches:
  title: 'No matching events'
  message: 'Try another name, place or organization.'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Meine Veranstaltungen'
subtitle: 'Verwalte Anmeldungen, Räume und Programm für die Veranstaltungen, die du leitest.'
group:
  ongoing: 'Aktuell'
  upcoming: 'Anstehend'
  ended: 'Beendet'
  archivedHint: 'Für alle Verwaltenden der Veranstaltung archiviert. Das Archivieren räumt nur diese Liste auf — die Veranstaltung funktioniert weiter wie bisher.'
view:
  archived: 'Archiviert'
action:
  create: 'Veranstaltung erstellen'
empty:
  title: 'Noch keine Veranstaltungen'
  message: 'Erstelle deine erste Veranstaltung, um Anmeldungen, Räume und Programm zu verwalten.'
allArchived:
  title: 'Keine aktiven Veranstaltungen'
  message: 'Alle deine Veranstaltungen sind archiviert. Erstelle eine neue oder öffne eine vergangene im Archiv unten.'
search:
  placeholder: 'Veranstaltungen suchen'
noMatches:
  title: 'Keine passenden Veranstaltungen'
  message: 'Versuch es mit einem anderen Namen, Ort oder einer anderen Organisation.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Mes événements'
subtitle: 'Gérez les inscriptions, les chambres et le programme des événements que vous dirigez.'
group:
  ongoing: 'En cours'
  upcoming: 'À venir'
  ended: 'Terminés'
  archivedHint: 'Archivés pour tous les gestionnaires de l’événement. L’archivage ne fait que ranger cette liste — l’événement continue de fonctionner comme avant.'
view:
  archived: 'Archivés'
action:
  create: 'Créer un événement'
empty:
  title: 'Aucun événement pour le moment'
  message: 'Créez votre premier événement pour gérer les inscriptions, les chambres et le programme.'
allArchived:
  title: 'Aucun événement actif'
  message: 'Tous vos événements sont archivés. Créez-en un nouveau ou ouvrez un événement passé dans les archives ci-dessous.'
search:
  placeholder: 'Rechercher des événements'
noMatches:
  title: 'Aucun événement correspondant'
  message: 'Essayez un autre nom, lieu ou organisation.'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Moje wydarzenia'
subtitle: 'Zarządzaj zapisami, pokojami i programem wydarzeń, które prowadzisz.'
group:
  ongoing: 'Trwające'
  upcoming: 'Nadchodzące'
  ended: 'Zakończone'
  archivedHint: 'Zarchiwizowane dla wszystkich zarządzających wydarzeniem. Archiwizacja tylko porządkuje tę listę — wydarzenie działa dalej jak dotąd.'
view:
  archived: 'Zarchiwizowane'
action:
  create: 'Utwórz wydarzenie'
empty:
  title: 'Brak wydarzeń'
  message: 'Utwórz swoje pierwsze wydarzenie, aby zarządzać zapisami, pokojami i programem.'
allArchived:
  title: 'Brak aktywnych wydarzeń'
  message: 'Wszystkie Twoje wydarzenia są zarchiwizowane. Utwórz nowe lub otwórz wcześniejsze w archiwum poniżej.'
search:
  placeholder: 'Szukaj wydarzeń'
noMatches:
  title: 'Brak pasujących wydarzeń'
  message: 'Spróbuj innej nazwy, miejsca lub organizacji.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Moje akce'
subtitle: 'Spravujte registrace, pokoje a program akcí, které vedete.'
group:
  ongoing: 'Probíhající'
  upcoming: 'Nadcházející'
  ended: 'Ukončené'
  archivedHint: 'Archivováno pro všechny správce akce. Archivace jen uklidí tento seznam — akce dál funguje jako dosud.'
view:
  archived: 'Archivované'
action:
  create: 'Vytvořit akci'
empty:
  title: 'Zatím žádné akce'
  message: 'Vytvořte svou první akci a začněte spravovat registrace, pokoje a program.'
allArchived:
  title: 'Žádné aktivní akce'
  message: 'Všechny vaše akce jsou archivované. Vytvořte novou nebo otevřete dřívější v archivu níže.'
search:
  placeholder: 'Hledat akce'
noMatches:
  title: 'Žádné odpovídající akce'
  message: 'Zkuste jiný název, místo nebo organizaci.'
</i18n>
