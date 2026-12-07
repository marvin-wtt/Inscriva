<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="t('subtitle')"
      icon="group_add"
      :width="560"
      @submit="onDialogOK"
      @cancel="onDialogCancel"
    >
      <div class="column no-wrap q-gutter-y-md">
        <div class="wishes-dialog__add rounded-lg column no-wrap q-gutter-y-sm">
          <div class="wishes-dialog__section-title">
            {{ t('add.title') }}
          </div>

          <q-select
            v-model="personId"
            :label="t('fields.person')"
            :options="personOptions"
            color="primary"
            emit-value
            map-options
            use-input
            fill-input
            hide-selected
            input-debounce="0"
            outlined
            rounded
            dense
            hide-bottom-space
            @filter="
              (search, update) => update(() => (personFilter = clean(search)))
            "
          />

          <q-select
            v-model="selected"
            :label="t('fields.wishes')"
            :options="wishOptions"
            :disable="personId === null"
            color="primary"
            emit-value
            map-options
            multiple
            use-chips
            use-input
            input-debounce="0"
            outlined
            rounded
            dense
            hide-bottom-space
            @filter="
              (search, update) => update(() => (wishFilter = clean(search)))
            "
          />

          <div class="row justify-end">
            <q-btn
              type="button"
              icon="add"
              rounded
              unelevated
              color="primary"
              :label="t('add.action')"
              :disable="selected.length === 0"
              :loading="adding"
              @click="add"
            />
          </div>
        </div>

        <div class="column no-wrap">
          <div class="row items-center no-wrap q-mb-xs">
            <div class="wishes-dialog__section-title col">
              {{ t('list.title', { count: rows.length }) }}
            </div>
            <q-input
              v-if="rows.length > 5"
              v-model="rowFilter"
              class="wishes-dialog__search"
              :placeholder="t('list.search')"
              dense
              outlined
              rounded
              clearable
            >
              <template #prepend>
                <q-icon
                  name="search"
                  size="18px"
                />
              </template>
            </q-input>
          </div>

          <q-list
            v-if="filteredRows.length > 0"
            dense
            separator
            class="wishes-dialog__list rounded-md"
          >
            <q-item
              v-for="row in filteredRows"
              :key="row.key"
            >
              <q-item-section>
                <q-item-label class="ellipsis">
                  {{ row.from.name }}
                  <q-icon
                    :name="row.mutual ? 'sync_alt' : 'arrow_forward'"
                    size="14px"
                    class="q-mx-xs"
                  >
                    <q-tooltip v-if="row.mutual">{{
                      t('list.mutual')
                    }}</q-tooltip>
                  </q-icon>
                  {{ row.to.name }}
                </q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-btn
                  type="button"
                  icon="delete"
                  flat
                  round
                  dense
                  color="error"
                  :aria-label="
                    t('list.remove', { from: row.from.name, to: row.to.name })
                  "
                  :loading="removing.has(row.key)"
                  @click="remove(row.from.id, row.to.id)"
                />
              </q-item-section>
            </q-item>
          </q-list>

          <div
            v-else
            class="wishes-dialog__empty"
          >
            {{ rows.length === 0 ? t('list.empty') : t('list.noMatch') }}
          </div>
        </div>
      </div>

      <template #actions>
        <q-btn
          type="submit"
          rounded
          color="primary"
          :label="t('action.done')"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { useDialogPluginComponent } from 'quasar';
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Roommate } from '@/types/Room';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import { useRoommatePreferenceStore } from '@/stores/roommate-preference-store';

const { people, initialPersonId = null } = defineProps<{
  /** The accepted registrations: the only people a wish can be made for. */
  people: Roommate[];
  initialPersonId?: string | null;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { t } = useI18n();
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const store = useRoommatePreferenceStore();

// Every change is saved right away; the dialog only collects the next one.
const personId = ref<string | null>(initialPersonId);
const selected = ref<string[]>([]);
const adding = ref(false);
const removing = reactive(new Set<string>());
const personFilter = ref('');
const wishFilter = ref('');
const rowFilter = ref<string | null>('');

const byId = computed(() => new Map(people.map((p) => [p.id, p])));

// All saved wishes of a person, including those for people who aren't
// accepted (any more): they aren't listed here, but a save keeps them.
function savedWishesOf(id: string): string[] {
  return (store.data ?? [])
    .filter((p) => p.fromRegistrationId === id)
    .map((p) => p.toRegistrationId);
}

watch(personId, () => {
  selected.value = [];
});

const rows = computed(() => {
  const preferences = store.data ?? [];
  const pairs = new Set(
    preferences.map((p) => `${p.fromRegistrationId}>${p.toRegistrationId}`),
  );
  return preferences
    .map((p) => ({
      key: `${p.fromRegistrationId}>${p.toRegistrationId}`,
      from: byId.value.get(p.fromRegistrationId),
      to: byId.value.get(p.toRegistrationId),
      mutual: pairs.has(`${p.toRegistrationId}>${p.fromRegistrationId}`),
    }))
    .filter(
      (row): row is typeof row & { from: Roommate; to: Roommate } =>
        !!row.from && !!row.to,
    )
    .sort(
      (a, b) =>
        a.from.name.localeCompare(b.from.name) ||
        a.to.name.localeCompare(b.to.name),
    );
});

const filteredRows = computed(() => {
  const needle = clean(rowFilter.value ?? '');
  return needle
    ? rows.value.filter(
        (row) =>
          row.from.name.toLowerCase().includes(needle) ||
          row.to.name.toLowerCase().includes(needle),
      )
    : rows.value;
});

function label(person: Roommate): string {
  return person.age === undefined
    ? person.name
    : `${person.name} (${person.age})`;
}

function clean(search: string): string {
  return search.toLowerCase().trim();
}

function optionsFor(search: string, exclude: Set<string>) {
  return people
    .filter((p) => !exclude.has(p.id))
    .filter((p) => !search || p.name.toLowerCase().includes(search))
    .map((p) => ({ label: label(p), value: p.id }));
}

const personOptions = computed(() => optionsFor(personFilter.value, new Set()));

// Who the person already wishes for is listed below, not offered again.
const wishOptions = computed(() => {
  const id = personId.value;
  return id === null
    ? []
    : optionsFor(wishFilter.value, new Set([id, ...savedWishesOf(id)]));
});

async function add() {
  const id = personId.value;
  if (id === null || selected.value.length === 0) {
    return;
  }
  adding.value = true;
  try {
    await store.updateWishes(id, [...savedWishesOf(id), ...selected.value]);
    personId.value = null;
    selected.value = [];
  } catch {
    // Reported by the store; the inputs stay for another try.
  } finally {
    adding.value = false;
  }
}

async function remove(fromId: string, toId: string) {
  const key = `${fromId}>${toId}`;
  removing.add(key);
  try {
    await store.updateWishes(
      fromId,
      savedWishesOf(fromId).filter((id) => id !== toId),
    );
  } catch {
    // Reported by the store.
  } finally {
    removing.delete(key);
  }
}
</script>

<style scoped>
.wishes-dialog__add {
  padding: 12px;

  background: var(--md3-surface-container);
}

.wishes-dialog__section-title {
  color: var(--md3-on-surface-variant);

  font-size: 12px;
  font-weight: 500;
}

.wishes-dialog__search {
  width: 180px;
}

.wishes-dialog__list {
  max-height: 280px;
  overflow: auto;

  border: 1px solid var(--md3-outline-variant);
}

.wishes-dialog__empty {
  padding: 16px;

  color: var(--md3-on-surface-variant);

  font-size: 13px;
  text-align: center;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Roommate wishes'
subtitle: 'Who wants to share a room with whom. Changes are saved right away.'
add:
  title: 'Add a wish'
  action: 'Add'
fields:
  person: 'Person'
  wishes: 'Wants to share a room with'
list:
  title: 'Wishes ({count})'
  search: 'Search'
  mutual: 'Mutual'
  remove: 'Remove the wish of {from} for {to}'
  empty: 'No wishes yet'
  noMatch: 'No matching wishes'
action:
  done: 'Done'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Zimmerwünsche'
subtitle: 'Wer mit wem in ein Zimmer möchte. Änderungen werden sofort gespeichert.'
add:
  title: 'Wunsch hinzufügen'
  action: 'Hinzufügen'
fields:
  person: 'Person'
  wishes: 'Möchte ein Zimmer teilen mit'
list:
  title: 'Wünsche ({count})'
  search: 'Suchen'
  mutual: 'Gegenseitig'
  remove: 'Wunsch von {from} für {to} entfernen'
  empty: 'Noch keine Wünsche'
  noMatch: 'Keine passenden Wünsche'
action:
  done: 'Fertig'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Souhaits de chambre'
subtitle: 'Qui souhaite partager une chambre avec qui. Les modifications sont enregistrées immédiatement.'
add:
  title: 'Ajouter un souhait'
  action: 'Ajouter'
fields:
  person: 'Personne'
  wishes: 'Souhaite partager une chambre avec'
list:
  title: 'Souhaits ({count})'
  search: 'Rechercher'
  mutual: 'Réciproque'
  remove: 'Supprimer le souhait de {from} pour {to}'
  empty: 'Aucun souhait pour le moment'
  noMatch: 'Aucun souhait correspondant'
action:
  done: 'Terminé'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Życzenia dotyczące pokoi'
subtitle: 'Kto chce mieszkać z kim w pokoju. Zmiany są zapisywane od razu.'
add:
  title: 'Dodaj życzenie'
  action: 'Dodaj'
fields:
  person: 'Osoba'
  wishes: 'Chce dzielić pokój z'
list:
  title: 'Życzenia ({count})'
  search: 'Szukaj'
  mutual: 'Wzajemne'
  remove: 'Usuń życzenie {from} dotyczące {to}'
  empty: 'Brak życzeń'
  noMatch: 'Brak pasujących życzeń'
action:
  done: 'Gotowe'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Přání spolubydlících'
subtitle: 'Kdo chce bydlet s kým na pokoji. Změny se ukládají hned.'
add:
  title: 'Přidat přání'
  action: 'Přidat'
fields:
  person: 'Osoba'
  wishes: 'Chce sdílet pokoj s'
list:
  title: 'Přání ({count})'
  search: 'Hledat'
  mutual: 'Vzájemné'
  remove: 'Odebrat přání osoby {from} ohledně {to}'
  empty: 'Zatím žádná přání'
  noMatch: 'Žádná odpovídající přání'
action:
  done: 'Hotovo'
</i18n>
