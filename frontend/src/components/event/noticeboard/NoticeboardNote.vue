<template>
  <article
    class="note rounded-xl"
    :class="{ 'note--open': open }"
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
            size="22px"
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
        <q-icon
          v-if="body"
          name="expand_more"
          class="note__chevron"
          :class="{ 'note__chevron--open': open }"
        />
      </div>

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
      class="note__meta"
    >
      {{
        note.updatedBy
          ? t('editedBy', { name: note.updatedBy.name, date: updated })
          : t('edited', { date: updated })
      }}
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

// The first line, without Markdown marks, as a hint of what opens.
const preview = computed<string>(() => {
  const line = body.value.split('\n').find((text) => text.trim()) ?? '';
  return line
    .replace(/^\s*(?:[-*+]\s+(?:\[[ x]]\s+)?|\d+\.\s+|#+\s+)/, '')
    .replace(/[*_~`]/g, '')
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1');
});

const updated = computed<string>(() => d(new Date(note.updatedAt), 'date'));

function toggle() {
  if (body.value) {
    open.value = !open.value;
  }
}
</script>

<style scoped>
.note {
  padding: 8px;
  background: var(--md3-surface-container-high);
  transition: background-color 150ms ease;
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

/* MD3 state layer on the part that opens the note. */
.note__toggle:not(.note__toggle--static):hover,
.note__toggle:focus-visible {
  background: color-mix(in srgb, var(--md3-on-surface) 8%, transparent);
}

.note__icon {
  flex: 0 0 auto;
  width: 40px;
  height: 40px;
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

.note__chevron {
  flex: 0 0 auto;
  color: var(--md3-on-surface-variant);
  transition: transform 200ms ease;
}

.note__chevron--open {
  transform: rotate(180deg);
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
  padding-top: 4px;
  padding-bottom: 4px;
  color: var(--md3-on-surface-variant);
  font-size: 0.75rem;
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
  .note__chevron {
    transition: none;
  }
}
</style>

<i18n lang="yaml" locale="en">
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
