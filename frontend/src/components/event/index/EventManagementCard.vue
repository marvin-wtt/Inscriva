<template>
  <q-card class="mgmt-card">
    <!-- Header: monogram, title, timing, overflow -->
    <div
      class="mgmt-card__head"
      role="link"
      tabindex="0"
      :aria-label="to(event.name)"
      @click="openEvent"
      @keyup.enter="openEvent"
    >
      <event-avatar
        :event-id="event.id"
        :name="to(event.name)"
        :logo="event.logo"
      />

      <div class="mgmt-card__heading">
        <div
          ref="titleRef"
          class="mgmt-card__title ellipsis-2-lines"
          @mouseenter="onTitleEnter"
          @mouseleave="showTitleTooltip = false"
        >
          {{ to(event.name) }}
          <q-tooltip
            v-model="showTitleTooltip"
            no-parent-event
            anchor="bottom start"
            self="top start"
          >
            {{ to(event.name) }}
          </q-tooltip>
        </div>
        <div class="mgmt-card__timing">
          <span class="mgmt-card__dates">{{ dateRange }}</span>
          <span class="mgmt-card__sep">·</span>
          <span :class="`mgmt-card__rel mgmt-card__rel--${phase}`">
            {{ relLabel }}
          </span>
        </div>
        <div class="mgmt-card__org">
          <q-icon
            name="apartment"
            size="13px"
          />
          <span class="ellipsis">{{ event.organizationName }}</span>
          <q-tooltip
            anchor="bottom start"
            self="top start"
          >
            {{ t('organization', { organization: event.organizationName }) }}
          </q-tooltip>
        </div>
      </div>

      <q-btn
        class="mgmt-card__more"
        icon="more_vert"
        round
        flat
        dense
        :aria-label="t('action.more')"
        @click.stop
        @keyup.enter.stop
      >
        <!-- Delete opens the data settings page, where everything
             irreversible is explained and confirmed. -->
        <event-card-menu
          :event
          :share-warning="shareWarning"
          @edit="go('management.event.settings')"
          @archive="archiveAction"
          @delete="go('management.event.settings.data')"
          @share="shareAction"
        />
      </q-btn>
    </div>

    <!-- Operational status -->
    <div class="mgmt-card__metrics">
      <!-- Capacity -->
      <div
        v-if="capacity"
        class="mgmt-card__capacity"
      >
        <div class="mgmt-card__capacity-head">
          <span class="mgmt-card__capacity-label">
            {{ t('capacity.label') }}
          </span>
          <span class="mgmt-card__capacity-count">
            {{ capacity.used }}
            <span class="mgmt-card__capacity-max">/{{ capacity.max }}</span>
          </span>
        </div>
        <div class="mgmt-card__capacity-track">
          <div
            class="mgmt-card__capacity-fill"
            :style="{ width: `${capacity.percent}%` }"
          />
        </div>
      </div>

      <event-registration-status-chip
        :event
        class="mgmt-card__status"
      />
    </div>

    <!-- Quick navigation -->
    <div
      v-if="quickLinks.length"
      class="mgmt-card__nav"
    >
      <q-btn
        v-for="link in quickLinks"
        :key="link.key"
        class="mgmt-card__nav-btn"
        :icon="link.icon"
        :label="link.label"
        no-caps
        unelevated
        @click="go(link.name)"
      />
    </div>
  </q-card>
</template>

<script lang="ts" setup>
import EventAvatar from '@/components/event/EventAvatar.vue';
import { useEventsStore } from '@/stores/events-store';
import { useRouter } from 'vue-router';
import EventCardMenu from '@/components/event/index/EventCardMenu.vue';
import { useI18n } from 'vue-i18n';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { copyToClipboard, useQuasar } from 'quasar';
import type { Event } from '@inscriva/common/entities';
import type { ScopePermission } from '@inscriva/common/permissions';
import { sumGroupValues, zonedInstant } from '@inscriva/common/utils';
import { computed, type Ref, ref } from 'vue';
import EventRegistrationStatusChip from '@/components/event/EventRegistrationStatusChip.vue';
import { usePermissions } from '@/composables/permissions';

const capsStore = useEventsStore();
const router = useRouter();
const quasar = useQuasar();
const { t, locale } = useI18n();
const { to } = useObjectTranslation();
const { canFor } = usePermissions();

const { event } = defineProps<{
  event: Event;
}>();

const titleRef = ref<HTMLElement>();
const showTitleTooltip = ref<boolean>(false);

function onTitleEnter() {
  const el = titleRef.value;
  // Only show the tooltip when the title is actually clamped/truncated.
  showTitleTooltip.value = !!el && el.scrollHeight > el.clientHeight;
}

const dateRange = computed<string>(() => {
  const formatter = new Intl.DateTimeFormat(locale.value, {
    day: 'numeric',
    month: 'short',
  });

  try {
    return formatter.formatRange(
      new Date(event.startAt),
      new Date(event.endAt),
    );
  } catch {
    return `${new Date(event.startAt).toLocaleDateString()} – ${new Date(
      event.endAt,
    ).toLocaleDateString()}`;
  }
});

type Phase = 'ongoing' | 'upcoming' | 'past';

const phase = computed<Phase>(() => {
  const now = Date.now();
  const start = zonedInstant(event.startAt, event.timezone).getTime();
  const end = zonedInstant(event.endAt, event.timezone).getTime();
  if (now < start) {
    return 'upcoming';
  }
  if (now > end) {
    return 'past';
  }
  return 'ongoing';
});

function relativeTime(target: Date): string {
  const rtf = new Intl.RelativeTimeFormat(locale.value, { numeric: 'auto' });
  const days = Math.round((target.getTime() - Date.now()) / 86_400_000);
  const abs = Math.abs(days);
  if (abs >= 60) {
    return rtf.format(Math.round(days / 30), 'month');
  }
  if (abs >= 14) {
    return rtf.format(Math.round(days / 7), 'week');
  }
  return rtf.format(days, 'day');
}

const relLabel = computed<string>(() => {
  if (phase.value === 'ongoing') {
    return t('phase.ongoing');
  }
  const target =
    phase.value === 'upcoming'
      ? zonedInstant(event.startAt, event.timezone)
      : zonedInstant(event.endAt, event.timezone);
  return relativeTime(target);
});

interface Capacity {
  max: number;
  free: number;
  used: number;
  percent: number;
}

const capacity = computed<Capacity | null>(() => {
  const max = sumGroupValues(event.maxParticipants);
  // Deleted registrations would read as free places.
  if (max <= 0 || event.registrationDataPurgedAt) {
    return null;
  }

  const free = event.freePlacesTotal;
  const used = Math.max(0, max - free);
  return {
    max,
    free,
    used,
    percent: Math.min(100, Math.max(0, (used / max) * 100)),
  };
});

// The public event page stays reachable outside the registration window, so the
// link is still worth sending — it just can't be signed up through. While the
// organization is unverified the page 403s for everyone but its managers, which
// is the one case where the link is of no use at all.
const shareWarning = computed<string | null>(() => {
  if (event.organizationVerificationStatus !== 'VERIFIED') {
    return t('share.unverified', { organization: event.organizationName });
  }

  switch (event.registrationStatus) {
    case 'upcoming':
      return t('share.upcoming');
    case 'closed':
      return t('share.closed');
    default:
      return null;
  }
});

interface QuickLink {
  key: string;
  icon: string;
  label: string;
  name: string;
  permission: ScopePermission<'event'>;
}

const quickLinks = computed<QuickLink[]>(() => {
  const links: QuickLink[] = [
    {
      key: 'dashboard',
      icon: 'dashboard',
      label: t('nav.dashboard'),
      name: 'management.event.dashboard',
      permission: 'event.registrations.view',
    },
    {
      key: 'participants',
      icon: 'groups',
      label: t('nav.participants'),
      name: 'management.event.participants',
      permission: 'event.registrations.view',
    },
  ];
  return links.filter((link) => canFor(event.id, link.permission));
});

const archiveLoading = ref<boolean>(false);

function go(name: string) {
  void router.push({ name, params: { eventId: event.id } });
}

function openEvent() {
  void router.push({
    name: 'management.event',
    params: {
      eventId: event.id,
    },
  });
}

function shareAction() {
  const url =
    window.location.origin +
    router.resolve({
      name: 'event',
      params: {
        eventId: event.id,
      },
    }).href;

  copyToClipboard(url)
    .then(() => {
      const warning = shareWarning.value;
      quasar.notify({
        type: warning ? 'warning' : 'positive',
        message: t('notification.share_success'),
        ...(warning ? { caption: warning } : {}),
        icon: warning ? 'warning' : 'assignment_turned_in',
      });
    })
    .catch(() => {
      quasar.notify({
        type: 'negative',
        message: t('notification.share_fail'),
      });
    });
}

function archiveAction(archived: boolean) {
  void withLoading(archiveLoading, async () => {
    await capsStore.setArchived(event.id, archived);
    quasar.notify({
      type: 'positive',
      color: 'positive',
      textColor: 'on-positive',
      position: 'top',
      message: archived
        ? t('notification.archived')
        : t('notification.unarchived'),
      actions: [
        {
          label: t('notification.undo'),
          color: 'on-positive',
          handler: () => archiveAction(!archived),
        },
      ],
    });
  });
}

async function withLoading(flag: Ref<boolean>, fn: () => Promise<void>) {
  flag.value = true;
  try {
    await fn();
  } finally {
    flag.value = false;
  }
}
</script>

<style scoped>
.mgmt-card {
  display: flex;
  flex-direction: column;
  gap: 14px;

  min-width: 0;
  padding: 16px;
  border-radius: 16px;

  background: var(--md3-surface-container);
  box-shadow: none;

  transition:
    box-shadow 0.2s cubic-bezier(0.2, 0, 0, 1),
    transform 0.2s cubic-bezier(0.2, 0, 0, 1);
}

.mgmt-card:hover {
  box-shadow:
    0 1px 2px rgba(0, 0, 0, 0.3),
    0 4px 8px 3px rgba(0, 0, 0, 0.15);
}

/* Header */
.mgmt-card__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;

  margin: -4px -4px 0 0;
  border-radius: 12px;
  cursor: pointer;
}

.mgmt-card__head:focus-visible {
  outline: 2px solid var(--md3-primary);
  outline-offset: 2px;
}

.mgmt-card__heading {
  flex: 1;
  min-width: 0;
}

.mgmt-card__title {
  color: var(--md3-on-surface);

  font-size: 16px;
  font-weight: 600;
  line-height: 1.3;
}

.ellipsis-2-lines {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
}

.mgmt-card__timing {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px;

  margin-top: 2px;

  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.mgmt-card__dates {
  color: var(--md3-on-surface-variant);
  font-weight: 600;
}

.mgmt-card__sep {
  color: var(--md3-outline);
}

.mgmt-card__rel {
  font-weight: 600;
  color: var(--md3-on-surface-variant);
}

.mgmt-card__rel--ongoing {
  color: var(--md3-primary);
}

.mgmt-card__org {
  display: flex;
  align-items: center;
  gap: 4px;

  min-width: 0;
  margin-top: 2px;

  color: var(--md3-on-surface-variant);
  font-size: 12px;
}

.mgmt-card__more {
  flex-shrink: 0;
  color: var(--md3-on-surface-variant);
}

/* Metrics */
.mgmt-card__metrics {
  display: flex;
  flex-direction: column;
  gap: 10px;

  /* Pin the lower block (capacity + status + nav) to the bottom so cards
     stay aligned even when the title or timing wraps to two lines */
  margin-top: auto;
}

.mgmt-card__capacity {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mgmt-card__capacity-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.mgmt-card__capacity-label {
  color: var(--md3-on-surface-variant);

  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.mgmt-card__capacity-count {
  color: var(--md3-on-surface);

  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.mgmt-card__capacity-max {
  color: var(--md3-on-surface-variant);
  font-weight: 500;
}

.mgmt-card__capacity-track {
  height: 6px;
  border-radius: 3px;
  overflow: hidden;

  background: var(--md3-surface-container-highest);
}

.mgmt-card__capacity-fill {
  height: 100%;
  border-radius: 3px;

  background: var(--md3-primary);

  transition: width 0.3s cubic-bezier(0.2, 0, 0, 1);
}

.mgmt-card__status {
  align-self: flex-start;
}

/* Quick navigation */
.mgmt-card__nav {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  padding-top: 14px;
  border-top: 1px solid var(--md3-outline-variant);
}

.mgmt-card__nav-btn {
  flex: 1 1 auto;

  border-radius: 10px;

  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface);

  font-size: 12px;
  font-weight: 500;
}

.mgmt-card__nav-btn:hover {
  background: var(--md3-surface-container-highest);
}
</style>

<i18n lang="yaml" locale="en">
nav:
  dashboard: 'Dashboard'
  participants: 'Participants'
capacity:
  label: 'Participants'
phase:
  ongoing: 'Ongoing'
organization: 'Owned by {organization}'
action:
  more: 'More actions'
share:
  closed: 'Registration is closed — visitors can view the event but cannot sign up.'
  upcoming: 'Registration has not opened yet — visitors can view the event but cannot sign up yet.'
  unverified: 'Only this event’s managers can open the link while {organization} is unverified.'
notification:
  archived: 'Event archived'
  unarchived: 'Event restored from the archive'
  undo: 'Undo'
  share_success: 'Link copied to clipboard'
  share_fail: 'Failed to copy link to clipboard'
</i18n>

<i18n lang="yaml" locale="de">
nav:
  dashboard: 'Dashboard'
  participants: 'Teilnehmende'
capacity:
  label: 'Teilnehmende'
phase:
  ongoing: 'Laufend'
organization: 'Gehört zu {organization}'
action:
  more: 'Weitere Aktionen'
share:
  closed: 'Die Anmeldung ist geschlossen — Besucher sehen die Veranstaltung, können sich aber nicht anmelden.'
  upcoming: 'Die Anmeldung ist noch nicht geöffnet — Besucher sehen die Veranstaltung, können sich aber noch nicht anmelden.'
  unverified: 'Solange {organization} nicht verifiziert ist, können nur die Verantwortlichen dieser Veranstaltung den Link öffnen.'
notification:
  archived: 'Veranstaltung archiviert'
  unarchived: 'Veranstaltung aus dem Archiv wiederhergestellt'
  undo: 'Rückgängig'
  share_success: 'Link in die Zwischenablage kopiert'
  share_fail: 'Fehler beim Kopieren des Links in die Zwischenablage'
</i18n>

<i18n lang="yaml" locale="fr">
nav:
  dashboard: 'Tableau de bord'
  participants: 'Participants'
capacity:
  label: 'Participants'
phase:
  ongoing: 'En cours'
organization: 'Appartient à {organization}'
action:
  more: "Plus d'actions"
share:
  closed: "Les inscriptions sont fermées — les visiteurs peuvent voir l'événement mais pas s’inscrire."

  upcoming: "Les inscriptions ne sont pas encore ouvertes — les visiteurs peuvent voir l'événement mais pas encore s’inscrire."

  unverified: 'Tant que {organization} n’est pas vérifiée, seuls les responsables de cet événement peuvent ouvrir le lien.'
notification:
  archived: 'Événement archivé'
  unarchived: 'Événement restauré depuis les archives'
  undo: 'Annuler'
  share_success: 'Lien copié dans le presse-papiers'
  share_fail: 'Échec de la copie du lien dans le presse-papiers'
</i18n>

<i18n lang="yaml" locale="pl">
nav:
  dashboard: 'Panel'
  participants: 'Uczestnicy'
capacity:
  label: 'Uczestnicy'
phase:
  ongoing: 'W trakcie'
organization: 'Należy do {organization}'
action:
  more: 'Więcej akcji'
share:
  closed: 'Rejestracja jest zamknięta — odwiedzający zobaczą wydarzenie, ale nie mogą się zapisać.'
  upcoming: 'Rejestracja jeszcze się nie rozpoczęła — odwiedzający zobaczą wydarzenie, ale nie mogą się jeszcze zapisać.'
  unverified: 'Dopóki {organization} nie zostanie zweryfikowana, link mogą otworzyć tylko osoby zarządzające tym wydarzeniem.'
notification:
  archived: 'Wydarzenie zarchiwizowane'
  unarchived: 'Wydarzenie przywrócone z archiwum'
  undo: 'Cofnij'
  share_success: 'Link skopiowany do schowka'
  share_fail: 'Błąd podczas kopiowania linku do schowka'
</i18n>

<i18n lang="yaml" locale="cs">
nav:
  dashboard: 'Přehled'
  participants: 'Účastníci'
capacity:
  label: 'Účastníci'
phase:
  ongoing: 'Probíhá'
organization: 'Patří organizaci {organization}'
action:
  more: 'Další akce'
share:
  closed: 'Registrace je uzavřena — návštěvníci akci uvidí, ale nemohou se přihlásit.'
  upcoming: 'Registrace ještě nezačala — návštěvníci akci uvidí, ale zatím se nemohou přihlásit.'
  unverified: 'Dokud není {organization} ověřena, může odkaz otevřít pouze správa této akce.'
notification:
  archived: 'Akce archivována'
  unarchived: 'Akce obnovena z archivu'
  undo: 'Zpět'
  share_success: 'Odkaz zkopírován do schránky'
  share_fail: 'Chyba při kopírování odkazu do schránky'
</i18n>
