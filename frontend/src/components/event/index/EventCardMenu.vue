<template>
  <q-menu>
    <q-list style="min-width: 100px">
      <!-- Sharing a event nobody can register for yet (or any more) is a valid
           thing to do, so the action stays available and only carries the
           caveat the parent computed for it. -->
      <q-item
        v-close-popup
        clickable
        @click="emit('share')"
      >
        <q-item-section avatar>
          <q-icon name="share" />
        </q-item-section>
        <q-item-section>
          <q-item-label>
            {{ t('action.share') }}
          </q-item-label>
        </q-item-section>
        <q-item-section
          v-if="shareWarning"
          side
        >
          <q-icon
            name="warning"
            color="warning"
            size="18px"
          />
        </q-item-section>
        <q-tooltip v-if="shareWarning">
          {{ shareWarning }}
        </q-tooltip>
      </q-item>

      <q-item
        v-if="can('event.edit')"
        v-close-popup
        clickable
        @click="emit('edit')"
      >
        <q-item-section avatar>
          <q-icon name="edit" />
        </q-item-section>
        <q-item-section>
          <q-item-label>
            {{ t('action.edit') }}
          </q-item-label>
        </q-item-section>
      </q-item>

      <q-item
        v-if="can('event.edit')"
        v-close-popup
        clickable
        @click="emit('archive', !event.archivedAt)"
      >
        <q-item-section avatar>
          <q-icon :name="event.archivedAt ? 'unarchive' : 'inventory_2'" />
        </q-item-section>
        <q-item-section>
          <q-item-label>
            {{ event.archivedAt ? t('action.unarchive') : t('action.archive') }}
          </q-item-label>
        </q-item-section>
      </q-item>

      <q-item
        v-if="can('event.delete')"
        v-close-popup
        class="text-negative"
        clickable
        @click="emit('delete')"
      >
        <q-item-section avatar>
          <q-icon name="delete" />
        </q-item-section>
        <q-item-section>
          <q-item-label>
            {{ t('action.delete') }}
          </q-item-label>
        </q-item-section>
      </q-item>
    </q-list>
  </q-menu>
</template>
<script lang="ts" setup>
import type { Event } from '@inscriva/common/entities';
import { useI18n } from 'vue-i18n';
import { usePermissions } from '@/composables/permissions';

const { t } = useI18n();
const { canFor } = usePermissions();

const { event, shareWarning = null } = defineProps<{
  event: Event;
  /** Caveat to attach to the share action, e.g. registration being closed. */
  shareWarning?: string | null;
}>();

const emit = defineEmits<{
  (e: 'share'): void;
  (e: 'edit'): void;
  (e: 'archive', archived: boolean): void;
  (e: 'delete'): void;
}>();

type Tail<T extends unknown[]> = T extends [unknown, ...infer Rest] ? Rest : [];

function can(...permissions: Tail<Parameters<typeof canFor>>): boolean {
  return canFor(event.id, ...permissions);
}
</script>

<i18n lang="yaml" locale="en">
action:
  archive: 'Archive'
  unarchive: 'Unarchive'
  delete: 'Delete'
  edit: 'Edit'
  share: 'Share'
</i18n>

<i18n lang="yaml" locale="de">
action:
  archive: 'Archivieren'
  unarchive: 'Wiederherstellen'
  delete: 'Löschen'
  edit: 'Bearbeiten'
  share: 'Teilen'
</i18n>

<i18n lang="yaml" locale="fr">
action:
  archive: 'Archiver'
  unarchive: 'Désarchiver'
  delete: 'Supprimer'
  edit: 'Éditer'
  share: 'Partager'
</i18n>

<i18n lang="yaml" locale="pl">
action:
  archive: 'Archiwizuj'
  unarchive: 'Przywróć z archiwum'
  delete: 'Usuń'
  edit: 'Edytuj'
  share: 'Udostępnij'
</i18n>

<i18n lang="yaml" locale="cs">
action:
  archive: 'Archivovat'
  unarchive: 'Obnovit z archivu'
  delete: 'Smazat'
  edit: 'Upravit'
  share: 'Sdílet'
</i18n>
