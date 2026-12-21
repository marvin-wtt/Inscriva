<template>
  <q-card
    flat
    class="header-card"
  >
    <div class="header-accent" />
    <q-card-section class="header-content">
      <q-skeleton
        v-if="loading || !event"
        type="rect"
        class="header-avatar header-avatar-skeleton"
      />
      <event-avatar
        v-else
        :event-id="event.id"
        :name="eventName"
        :logo="event.logo"
        :size="quasar.screen.lt.sm ? 40 : 48"
        class="header-avatar"
      />

      <div class="header-text">
        <q-skeleton
          v-if="loading"
          type="text"
          width="45%"
          class="event-title"
        />
        <h1
          v-else
          class="event-title"
        >
          {{ eventName }}
        </h1>

        <div
          v-if="loading"
          class="status-row"
        >
          <q-skeleton
            v-for="width in ['112px', '96px', '180px']"
            :key="width"
            type="rect"
            :width="width"
            class="status-pill-skeleton"
          />
        </div>
        <div
          v-else
          class="status-row"
        >
          <dashboard-phase-switcher />
          <span
            v-if="timing"
            class="status-pill timing-pill"
          >
            <q-icon
              name="schedule"
              size="16px"
            />
            {{ timing }}
          </span>
          <event-registration-status-chip
            v-if="event && showRegistrationStatus"
            :event
            :editable="canEditWindow"
            :loading="windowSaving"
            @edit="editWindow"
          />
        </div>

        <div
          v-if="loading"
          class="event-meta"
        >
          <q-skeleton
            v-for="width in ['132px', '176px', '96px']"
            :key="width"
            type="text"
            :width="width"
          />
        </div>
        <ul
          v-else
          class="event-meta"
        >
          <li class="meta-item">
            <q-icon name="calendar_month" />
            <span>{{ dateRange }}</span>
          </li>
          <li
            v-if="location"
            class="meta-item"
          >
            <q-icon name="location_on" />
            <span>{{ location }}</span>
          </li>
          <li class="meta-item">
            <q-icon name="cake" />
            <span>
              {{ t('ageRange', { min: event?.minAge, max: event?.maxAge }) }}
            </span>
          </li>
          <li
            v-if="event?.organizationName"
            class="meta-item"
          >
            <q-icon name="apartment" />
            <span>{{ event.organizationName }}</span>
            <q-tooltip>{{ t('organization') }}</q-tooltip>
          </li>
        </ul>
      </div>

      <copy-event-link-button
        v-if="showCopyLink"
        :event
        class="copy-link-btn"
      />
    </q-card-section>

    <!-- Phones have no navigation rail, so the shortcuts stand in for it. -->
    <q-card-section
      v-if="$slots.actions"
      class="header-shortcuts"
    >
      <slot name="actions" />
    </q-card-section>
  </q-card>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { storeToRefs } from 'pinia';
import EventAvatar from '@/components/event/EventAvatar.vue';
import DashboardPhaseSwitcher from '@/components/event/dashboard/DashboardPhaseSwitcher.vue';
import CopyEventLinkButton from '@/components/event/dashboard/CopyEventLinkButton.vue';
import EventRegistrationStatusChip from '@/components/event/EventRegistrationStatusChip.vue';
import RegistrationScheduleDialog, {
  type RegistrationScheduleResult,
} from '@/components/event/RegistrationScheduleDialog.vue';
import { registrationStatus } from '@/composables/registrationStatus';
import { usePermissions } from '@/composables/permissions';
import { isRetentionPurged } from '@inscriva/common/privacy';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { eventDayOf, useEventPhase } from '@/composables/eventPhase';
import { daysBetweenDates, formatLocalDate } from '@/utils/date';

// While `loading` everything derived from the event is skeletonized. Quick
// actions come in through the `actions` slot.
const { loading = false } = defineProps<{
  loading?: boolean;
}>();

const { t, d } = useI18n();
const { to } = useObjectTranslation();
const quasar = useQuasar();
const eventDetailsStore = useEventDetailsStore();
const { actualPhase } = useEventPhase();
const { can } = usePermissions();

const { data: event } = storeToRefs(eventDetailsStore);

const eventName = computed(() => to(event.value?.name));
const location = computed(() => to(event.value?.location ?? undefined));

const dateRange = computed(() => {
  if (!event.value) {
    return '';
  }
  return `${d(new Date(event.value.startAt), 'short')} – ${d(
    new Date(event.value.endAt),
    'short',
  )}`;
});

// Describes the event as it actually is, also while another phase is previewed.
const timing = computed<string | undefined>(() => {
  if (!event.value) {
    return undefined;
  }
  const today = formatLocalDate(new Date());

  switch (actualPhase.value) {
    case 'running':
      return t('timing.day', eventDayOf(event.value, today));
    case 'wrapUp':
      return t('timing.over');
    default: {
      const days = daysBetweenDates(new Date(), new Date(event.value.startAt));
      return days <= 0 ? t('timing.today') : t('timing.until', { days });
    }
  }
});

// Once the event runs, a closed registration is a given; one still open is news.
const showRegistrationStatus = computed<boolean>(
  () =>
    (actualPhase.value !== 'running' && actualPhase.value !== 'wrapUp') ||
    (!!event.value &&
      ['open', 'closes'].includes(registrationStatus(event.value).kind)),
);

// The link is for getting registrations: from setting up until registration
// closes, and later only while it is still open.
const showCopyLink = computed<boolean>(
  () =>
    actualPhase.value === 'setup' ||
    actualPhase.value === 'registration' ||
    (!!event.value &&
      ['open', 'closes'].includes(registrationStatus(event.value).kind)),
);

// After a deletion the window is frozen (architecture/privacy.md, 8).
const canEditWindow = computed<boolean>(
  () => !!event.value && can('event.edit') && !isRetentionPurged(event.value),
);

const windowSaving = ref<boolean>(false);

function editWindow() {
  const current = event.value;
  if (!current) {
    return;
  }
  quasar
    .dialog({
      component: RegistrationScheduleDialog,
      componentProps: {
        name: eventName.value,
        opensAt: current.registrationOpensAt,
        closesAt: current.registrationClosesAt,
      },
    })
    .onOk((result: RegistrationScheduleResult) => void saveWindow(result));
}

async function saveWindow(result: RegistrationScheduleResult) {
  windowSaving.value = true;
  try {
    await eventDetailsStore.updateData(result);
  } finally {
    windowSaving.value = false;
  }
}
</script>

<style scoped>
.header-card {
  position: relative;
  overflow: hidden;
  border-radius: 28px;
  background: var(--md3-surface-container);
}

.header-accent {
  position: absolute;
  inset: 0 0 auto;
  z-index: 1;
  height: 4px;
  background: linear-gradient(90deg, var(--md3-primary), var(--md3-tertiary));
}

.header-content {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: start;
  gap: 16px;
  padding: 20px 24px 16px;
}

.header-avatar-skeleton {
  width: 48px;
  height: 48px;
  border-radius: 13px;
}

.header-text {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.event-title {
  margin: 0;
  color: var(--md3-on-surface);
  font-size: 1.75rem;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}

.status-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 26px;
  padding: 3px 10px;
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  border: none;
  border-radius: 999px;
}

.timing-pill {
  color: var(--md3-on-primary-container);
  background: var(--md3-primary-container);
}

.status-pill-skeleton {
  height: 26px;
  border-radius: 999px;
}

.event-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  color: var(--md3-on-surface-variant);
  font-size: 0.8125rem;
}

.meta-item .q-icon {
  flex: 0 0 auto;
  color: var(--md3-primary);
  font-size: 16px;
}

.meta-item span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* One row, shared evenly: a lone shortcut takes the full width. */
.header-shortcuts {
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  gap: 8px;
  padding: 0 16px 16px;
}

@media (max-width: 599px) {
  .header-content {
    grid-template-columns: auto minmax(0, 1fr);
    gap: 12px;
    padding: 16px;
  }

  .header-avatar-skeleton {
    width: 40px;
    height: 40px;
    border-radius: 11px;
  }

  .event-title {
    font-size: 1.5rem;
  }

  .copy-link-btn {
    grid-column: 1 / -1;
  }
}
</style>

<i18n lang="yaml" locale="en">
organization: 'Owning organization'
ageRange: 'Ages {min}–{max}'
timing:
  until: '{days} days to go'
  today: 'Starts today'
  day: 'Day {day} of {days}'
  over: 'Finished'
</i18n>

<i18n lang="yaml" locale="de">
organization: 'Besitzende Organisation'
ageRange: 'Alter {min}–{max}'
timing:
  until: 'Noch {days} Tage'
  today: 'Beginnt heute'
  day: 'Tag {day} von {days}'
  over: 'Beendet'
</i18n>

<i18n lang="yaml" locale="fr">
organization: 'Organisation propriétaire'
ageRange: 'De {min} à {max} ans'
timing:
  until: 'Encore {days} jours'
  today: "Commence aujourd'hui"
  day: 'Jour {day} sur {days}'
  over: 'Terminé'
</i18n>

<i18n lang="yaml" locale="pl">
organization: 'Organizacja właścicielska'
ageRange: 'Wiek {min}–{max}'
timing:
  until: 'Pozostało {days} dni'
  today: 'Zaczyna się dziś'
  day: 'Dzień {day} z {days}'
  over: 'Zakończono'
</i18n>

<i18n lang="yaml" locale="cs">
organization: 'Vlastnící organizace'
ageRange: 'Věk {min}–{max}'
timing:
  until: 'Zbývá {days} dní'
  today: 'Začíná dnes'
  day: 'Den {day} z {days}'
  over: 'Ukončeno'
</i18n>
