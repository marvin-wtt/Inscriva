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
        :subtitle="t('subtitle')"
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

      <!-- Archive -->
      <section
        v-else-if="activeView === 'archived'"
        class="event-mgmt__archive"
        data-test="event-archive"
      >
        <div class="row items-center no-wrap q-gutter-x-sm">
          <q-btn
            icon="arrow_back"
            :aria-label="t('action.backToActive')"
            flat
            round
            dense
            data-test="event-archive-back"
            @click="view = 'active'"
          />
          <div class="text-subtitle1 text-weight-medium">
            {{ t('view.archived') }}
          </div>
          <q-badge
            rounded
            class="event-mgmt__count"
            :label="archivedEvents.length"
          />
        </div>
        <div class="event-mgmt__subtitle text-body2 q-mt-xs">
          {{ t('group.archivedHint') }}
        </div>
        <div class="results-grid">
          <event-management-card
            v-for="event in archivedEvents"
            :key="event.id"
            :event
          />
        </div>
      </section>

      <!-- Empty: no events at all, or every event is archived -->
      <div
        v-else-if="groups.length === 0"
        class="event-mgmt__empty column items-center justify-center"
        data-test="event-empty"
      >
        <q-icon
          :name="hasArchived ? 'inventory_2' : 'cabin'"
          size="64px"
          class="event-mgmt__empty-icon"
        />
        <div class="text-h6 q-mt-md">
          {{ hasArchived ? t('allArchived.title') : t('empty.title') }}
        </div>
        <div class="event-mgmt__subtitle text-body2 q-mt-xs text-center">
          {{ hasArchived ? t('allArchived.message') : t('empty.message') }}
        </div>
        <div class="row q-gutter-sm justify-center q-mt-lg">
          <q-btn
            :label="t('action.create')"
            color="primary"
            icon="add"
            unelevated
            no-caps
            rounded
            @click="onCreateEvent()"
          />
          <q-btn
            v-if="hasArchived"
            :label="t('action.showArchive')"
            icon="inventory_2"
            flat
            no-caps
            rounded
            @click="view = 'archived'"
          />
        </div>
      </div>

      <!-- Timeline groups -->
      <template v-else>
        <event-card-section
          v-for="group in groups"
          :key="group.key"
          :header="group.header"
          :icon="group.icon"
          :events="group.events"
        />

        <!-- Quiet way into the archive, below everything that is active -->
        <div
          v-if="hasArchived"
          class="event-mgmt__archive-link"
        >
          <q-btn
            :label="
              t('action.showArchiveCount', { count: archivedEvents.length })
            "
            icon="inventory_2"
            icon-right="chevron_right"
            flat
            no-caps
            rounded
            data-test="event-archive-open"
            @click="view = 'archived'"
          />
        </div>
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
import EventManagementCard from '@/components/event/index/EventManagementCard.vue';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import { isEventArchived, phaseOf, type EventPhase } from '@/utils/eventPhase';
import { useQuasar } from 'quasar';
import { useCreateEventFlow } from '@/composables/createEventFlow';

const { t } = useI18n();
const quasar = useQuasar();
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

const groups = computed<Group[]>(() => {
  const all = (events.value ?? []).filter((event) => !isEventArchived(event));

  const ongoing = all
    .filter((event) => phaseOf(event) === 'ongoing')
    .toSorted(byStartAsc);
  const upcoming = all
    .filter((event) => phaseOf(event) === 'upcoming')
    .toSorted(byStartAsc);
  const ended = all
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

const archivedEvents = computed<Event[]>(() => {
  return (events.value ?? []).filter(isEventArchived).toSorted(byStartDesc);
});

const hasArchived = computed<boolean>(() => archivedEvents.value.length > 0);

type View = 'active' | 'archived';

// Only the user's choice is stored; the archive view falls back to the active
// one once its last event is unarchived.
const view = ref<View>('active');
const activeView = computed<View>(() =>
  view.value === 'archived' && hasArchived.value ? 'archived' : 'active',
);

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

.event-mgmt__subtitle {
  color: var(--md3-on-surface-variant);
}

.event-mgmt__archive {
  margin-top: 28px;
}

.event-mgmt__archive .results-grid {
  margin-top: 16px;
}

.event-mgmt__archive-link {
  margin-top: 32px;
  color: var(--md3-on-surface-variant);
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
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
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
  showArchive: 'Show archive'
  showArchiveCount: 'Archived events ({count})'
  backToActive: 'Back to active events'
empty:
  title: 'No events yet'
  message: 'Create your first event to start managing registrations, rooms and program.'
allArchived:
  title: 'No active events'
  message: 'All your events are archived. Create a new event, or find past ones in the archive.'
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
  showArchive: 'Archiv anzeigen'
  showArchiveCount: 'Archivierte Veranstaltungen ({count})'
  backToActive: 'Zurück zu aktiven Veranstaltungen'
empty:
  title: 'Noch keine Veranstaltungen'
  message: 'Erstelle deine erste Veranstaltung, um Anmeldungen, Räume und Programm zu verwalten.'
allArchived:
  title: 'Keine aktiven Veranstaltungen'
  message: 'Alle deine Veranstaltungen sind archiviert. Erstelle eine neue Veranstaltung oder finde vergangene im Archiv.'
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
  showArchive: 'Voir les archives'
  showArchiveCount: 'Événements archivés ({count})'
  backToActive: 'Retour aux événements actifs'
empty:
  title: 'Aucun événement pour le moment'
  message: 'Créez votre premier événement pour gérer les inscriptions, les chambres et le programme.'
allArchived:
  title: 'Aucun événement actif'
  message: 'Tous vos événements sont archivés. Créez un nouvel événement ou retrouvez les précédents dans les archives.'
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
  showArchive: 'Pokaż archiwum'
  showArchiveCount: 'Zarchiwizowane wydarzenia ({count})'
  backToActive: 'Wróć do aktywnych wydarzeń'
empty:
  title: 'Brak wydarzeń'
  message: 'Utwórz swoje pierwsze wydarzenie, aby zarządzać zapisami, pokojami i programem.'
allArchived:
  title: 'Brak aktywnych wydarzeń'
  message: 'Wszystkie Twoje wydarzenia są zarchiwizowane. Utwórz nowe wydarzenie lub znajdź poprzednie w archiwum.'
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
  showArchive: 'Zobrazit archiv'
  showArchiveCount: 'Archivované akce ({count})'
  backToActive: 'Zpět na aktivní akce'
empty:
  title: 'Zatím žádné akce'
  message: 'Vytvořte svou první akci a začněte spravovat registrace, pokoje a program.'
allArchived:
  title: 'Žádné aktivní akce'
  message: 'Všechny vaše akce jsou archivované. Vytvořte novou akci nebo najděte dřívější v archivu.'
</i18n>
