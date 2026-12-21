<template>
  <article
    class="note"
    :class="{ 'note--open': open, 'note--pinned': note.pinned }"
    :data-test="`noticeboard-note-${note.id}`"
  >
    <div class="note__header row no-wrap items-center">
      <div
        class="note__toggle row no-wrap items-center col"
        :class="{ 'note__toggle--static': !body }"
        :role="body ? 'button' : undefined"
        :tabindex="body ? 0 : undefined"
        :aria-expanded="body ? open : undefined"
        @click="toggle"
        @keydown.enter.prevent="toggle"
        @keydown.space.prevent="toggle"
      >
        <div class="note__icon rounded-md row items-center justify-center">
          <q-icon
            :name="note.icon"
            size="24px"
          />
        </div>
        <div class="note__heading col">
          <div class="row no-wrap items-center">
            <span class="note__title ellipsis">{{ title }}</span>
            <q-icon
              v-if="note.pinned"
              :aria-label="t('pinned')"
              name="push_pin"
              size="14px"
              class="note__pin"
            />
          </div>
          <div
            v-if="!open && preview"
            class="note__preview ellipsis"
          >
            {{ preview }}
          </div>
        </div>
        <country-icon
          v-if="showGroup && note.group"
          :country="note.group"
          class="note__flag"
        />
      </div>

      <m-btn
        v-if="action"
        :href="action.href"
        :target="opensPage ? '_blank' : undefined"
        :rel="opensPage ? 'noopener noreferrer' : undefined"
        :aria-label="actionLabel"
        :icon="ACTION_ICONS[action.kind]"
        data-test="noticeboard-action"
        class="note__action"
        secondary
        tonal
        no-caps
        dense
      >
        <span class="note__action-label ellipsis">{{ actionLabel }}</span>
      </m-btn>

      <m-btn
        v-if="canEdit || canDelete"
        :aria-label="t('action.more')"
        icon="more_vert"
        data-test="noticeboard-more"
        text
        round
      >
        <q-menu
          anchor="bottom right"
          self="top right"
        >
          <q-list style="min-width: 160px">
            <q-item
              v-if="canEdit"
              v-close-popup
              clickable
              data-test="noticeboard-edit"
              @click="emit('edit')"
            >
              <q-item-section avatar>
                <q-icon name="edit" />
              </q-item-section>
              <q-item-section>{{ t('action.edit') }}</q-item-section>
            </q-item>
            <q-item
              v-if="canEdit"
              v-close-popup
              clickable
              data-test="noticeboard-pin"
              @click="emit('pin')"
            >
              <q-item-section avatar>
                <q-icon :name="note.pinned ? 'o_push_pin' : 'push_pin'" />
              </q-item-section>
              <q-item-section>
                {{ note.pinned ? t('action.unpin') : t('action.pin') }}
              </q-item-section>
            </q-item>
            <q-item
              v-if="canDelete"
              v-close-popup
              clickable
              class="text-error"
              data-test="noticeboard-delete"
              @click="emit('delete')"
            >
              <q-item-section avatar>
                <q-icon name="delete" />
              </q-item-section>
              <q-item-section>{{ t('action.delete') }}</q-item-section>
            </q-item>
          </q-list>
        </q-menu>
      </m-btn>
    </div>

    <q-slide-transition>
      <div
        v-if="open && body"
        class="note__body"
      >
        <notes-view
          :model-value="body"
          :phone-country="phoneCountry"
          plain
        />
      </div>
    </q-slide-transition>

    <div
      v-if="open"
      class="note__meta row no-wrap items-center justify-end"
      :title="edited"
      :aria-label="edited"
    >
      <q-icon
        name="history"
        size="14px"
      />
      <span class="ellipsis">
        {{ note.updatedBy ? `${note.updatedBy.name} · ${updated}` : updated }}
      </span>
    </div>
  </article>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { EventNote } from '@inscriva/common/entities';
import NotesView from '@/components/common/notes/NotesView.vue';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import { useObjectTranslation } from '@/composables/objectTranslation';
import {
  type NoteAction,
  type NoteActionKind,
  noteAction,
  notePreview,
} from '@/components/event/noticeboard/noteAction';

const {
  note,
  phoneCountry,
  showGroup = false,
} = defineProps<{
  note: EventNote;
  /** Where national phone numbers in the text are read. */
  phoneCountry?: string | undefined;
  showGroup?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}>();

const open = defineModel<boolean>('open', { default: false });

const emit = defineEmits<{
  edit: [];
  pin: [];
  delete: [];
}>();

const { t, d } = useI18n();
const { to } = useObjectTranslation();

const title = computed<string>(() => to(note.title));
const body = computed<string>(() => (note.body ? to(note.body).trim() : ''));

const preview = computed<string>(() => notePreview(body.value));

// A number to call or a place to open from the row, without opening the note.
const action = computed<NoteAction | null>(() =>
  noteAction(body.value, phoneCountry),
);

const opensPage = computed<boolean>(
  () => action.value?.kind === 'link' || action.value?.kind === 'map',
);

const ACTION_ICONS: Record<NoteActionKind, string> = {
  call: 'call',
  map: 'map',
  mail: 'mail',
  link: 'open_in_new',
};

const actionLabel = computed<string>(() => {
  const value = action.value;
  if (!value) {
    return '';
  }
  return value.kind === 'link' && value.host
    ? value.host
    : t(`quick.${value.kind}`);
});

const updated = computed<string>(() => d(new Date(note.updatedAt), 'date'));

const edited = computed<string>(() =>
  note.updatedBy
    ? t('editedBy', { name: note.updatedBy.name, date: updated.value })
    : t('edited', { date: updated.value }),
);

function toggle() {
  if (body.value) {
    open.value = !open.value;
  }
}
</script>

<style scoped>
/* Small corners: the list rounds its outer ones, so the notes read as one
   connected group. */
.note {
  padding: 6px 8px;
  border-radius: 4px;
  background: var(--md3-surface-container-high);
  container-type: inline-size;
  transition:
    background-color 150ms ease,
    border-radius 200ms ease;
}

.note--open {
  background: var(--md3-surface-container-highest);
}

.note__header {
  gap: 4px;
}

.note__toggle {
  gap: 12px;
  min-width: 0;
  padding: 4px;
  border-radius: 12px;
  outline: none;
  cursor: pointer;
}

.note__toggle--static {
  cursor: default;
}

/* MD3 state layer on the part that opens the note. Hover only where a pointer
   hovers: touch browsers keep :hover on the last row tapped. */
.note__toggle:focus-visible {
  background: color-mix(in srgb, var(--md3-on-surface) 8%, transparent);
}

@media (hover: hover) {
  .note__toggle:not(.note__toggle--static):hover {
    background: color-mix(in srgb, var(--md3-on-surface) 8%, transparent);
  }
}

/* A bare icon; the tonal box marks only pinned and open notes. */
.note__icon {
  flex: 0 0 auto;
  width: 40px;
  height: 40px;
  color: var(--md3-on-surface-variant);
  transition:
    background-color 150ms ease,
    color 150ms ease;
}

.note--pinned .note__icon {
  color: var(--md3-on-secondary-container);
  background: var(--md3-secondary-container);
}

.note--open .note__icon {
  color: var(--md3-on-primary-container);
  background: var(--md3-primary-container);
}

.note__heading {
  min-width: 0;
}

.note__title {
  color: var(--md3-on-surface);
  font-size: 0.9375rem;
  font-weight: 600;
  line-height: 1.35;
}

.note__pin {
  flex: 0 0 auto;
  margin-left: 6px;
  color: var(--md3-primary);
}

.note__preview {
  color: var(--md3-on-surface-variant);
  font-size: 0.8125rem;
  line-height: 1.35;
}

.note__flag {
  flex: 0 0 auto;
  width: 20px;
  border-radius: 2px;
}

.note__action {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 40%;
  padding: 0 12px;
}

.note__action-label {
  margin-left: 6px;
}

/* Narrow cards: the action shrinks to its icon. */
@container (max-width: 360px) {
  .note__action {
    padding: 0 8px;
  }

  .note__action-label {
    display: none;
  }
}

/* Aligned with the title, past the icon. */
.note__body,
.note__meta {
  padding-left: 56px;
  padding-right: 8px;
}

.note__body {
  padding-top: 4px;
  padding-bottom: 4px;
  font-size: 0.875rem;
}

.note__meta {
  gap: 4px;
  padding-top: 2px;
  padding-bottom: 2px;
  color: var(--md3-on-surface-variant);
  font-size: 0.6875rem;
}

/* Phones: the text takes the full width under the icon. */
@media (max-width: 599px) {
  .note__body,
  .note__meta {
    padding-left: 4px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .note,
  .note__icon {
    transition: none;
  }
}
</style>

<i18n lang="yaml" locale="en">
quick:
  call: 'Call'
  map: 'Open map'
  mail: 'Email'
  link: 'Open'
pinned: 'Pinned'
edited: 'Edited on {date}'
editedBy: 'Edited by {name} on {date}'
action:
  more: 'More actions'
  edit: 'Edit'
  pin: 'Pin'
  unpin: 'Unpin'
  delete: 'Delete'
</i18n>

<i18n lang="yaml" locale="de">
quick:
  call: 'Anrufen'
  map: 'Karte öffnen'
  mail: 'E-Mail'
  link: 'Öffnen'
pinned: 'Angeheftet'
edited: 'Bearbeitet am {date}'
editedBy: 'Bearbeitet von {name} am {date}'
action:
  more: 'Weitere Aktionen'
  edit: 'Bearbeiten'
  pin: 'Anheften'
  unpin: 'Lösen'
  delete: 'Löschen'
</i18n>

<i18n lang="yaml" locale="fr">
quick:
  call: 'Appeler'
  map: 'Ouvrir la carte'
  mail: 'E-mail'
  link: 'Ouvrir'
pinned: 'Épinglée'
edited: 'Modifiée le {date}'
editedBy: 'Modifiée par {name} le {date}'
action:
  more: "Plus d'actions"
  edit: 'Modifier'
  pin: 'Épingler'
  unpin: 'Désépingler'
  delete: 'Supprimer'
</i18n>

<i18n lang="yaml" locale="pl">
quick:
  call: 'Zadzwoń'
  map: 'Otwórz mapę'
  mail: 'E-mail'
  link: 'Otwórz'
pinned: 'Przypięta'
edited: 'Edytowano {date}'
editedBy: 'Edytował(a) {name}, {date}'
action:
  more: 'Więcej działań'
  edit: 'Edytuj'
  pin: 'Przypnij'
  unpin: 'Odepnij'
  delete: 'Usuń'
</i18n>

<i18n lang="yaml" locale="cs">
quick:
  call: 'Zavolat'
  map: 'Otevřít mapu'
  mail: 'E-mail'
  link: 'Otevřít'
pinned: 'Připnuto'
edited: 'Upraveno {date}'
editedBy: 'Upravil(a) {name}, {date}'
action:
  more: 'Další akce'
  edit: 'Upravit'
  pin: 'Připnout'
  unpin: 'Odepnout'
  delete: 'Smazat'
</i18n>
