<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="t('subtitle')"
      icon="favorite"
      :width="520"
      @submit="save"
      @cancel="onDialogCancel"
    >
      <div class="column no-wrap q-gutter-y-md">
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
          hide-bottom-space
          @filter="
            (search, update) => update(() => (wishFilter = clean(search)))
          "
        />

        <div
          v-if="wishedBy.length > 0"
          class="wishes-dialog__caption"
        >
          {{ t('wishedBy', { names: wishedBy.join(', ') }) }}
        </div>

        <div v-if="overview.length > 0">
          <div class="wishes-dialog__overview-title">
            {{ t('overview') }}
          </div>
          <q-list
            dense
            class="wishes-dialog__overview rounded-md"
          >
            <q-item
              v-for="entry in overview"
              :key="entry.id"
              clickable
              :active="entry.id === personId"
              active-class="wishes-dialog__overview--active"
              @click="personId = entry.id"
            >
              <q-item-section>
                <q-item-label class="ellipsis">{{ entry.name }}</q-item-label>
                <q-item-label
                  caption
                  class="ellipsis"
                >
                  {{ entry.wishes }}
                </q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </div>
      </div>

      <template #actions>
        <q-btn
          type="reset"
          outline
          rounded
          color="primary"
          :label="t('action.close')"
        />
        <q-btn
          type="submit"
          rounded
          color="primary"
          :label="t('action.save')"
          :disable="!dirty"
          :loading="saving"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { useDialogPluginComponent } from 'quasar';
import { computed, ref, watch } from 'vue';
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
const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent();
const store = useRoommatePreferenceStore();

const personId = ref<string | null>(initialPersonId);
const selected = ref<string[]>([]);
const saving = ref(false);
const personFilter = ref('');
const wishFilter = ref('');

const byId = computed(() => new Map(people.map((p) => [p.id, p])));

const savedWishes = computed<string[]>(() =>
  (store.data ?? [])
    .filter((p) => p.fromRegistrationId === personId.value)
    .map((p) => p.toRegistrationId),
);

// Wishes for people who aren't accepted (any more) can't be picked here, but
// a save keeps them.
const hiddenWishes = computed<string[]>(() =>
  savedWishes.value.filter((id) => !byId.value.has(id)),
);

watch(
  personId,
  () => {
    selected.value = savedWishes.value.filter((id) => byId.value.has(id));
  },
  { immediate: true },
);

const dirty = computed<boolean>(() => {
  const saved = savedWishes.value.filter((id) => byId.value.has(id));
  return (
    personId.value !== null &&
    (saved.length !== selected.value.length ||
      saved.some((id) => !selected.value.includes(id)))
  );
});

const wishedBy = computed<string[]>(() =>
  (store.data ?? [])
    .filter((p) => p.toRegistrationId === personId.value)
    .map((p) => byId.value.get(p.fromRegistrationId)?.name)
    .filter((name) => name !== undefined),
);

const overview = computed(() => {
  const wishes = new Map<string, string[]>();
  for (const preference of store.data ?? []) {
    const to = byId.value.get(preference.toRegistrationId);
    if (to && byId.value.has(preference.fromRegistrationId)) {
      const list = wishes.get(preference.fromRegistrationId) ?? [];
      wishes.set(preference.fromRegistrationId, [...list, to.name]);
    }
  }
  return [...wishes]
    .map(([id, names]) => ({
      id,
      name: byId.value.get(id)!.name,
      wishes: names.join(', '),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
});

function label(person: Roommate): string {
  return person.age === undefined
    ? person.name
    : `${person.name} (${person.age})`;
}

function clean(search: string): string {
  return search.toLowerCase().trim();
}

function optionsFor(search: string, exclude: string | null = null) {
  return people
    .filter((p) => p.id !== exclude)
    .filter((p) => !search || p.name.toLowerCase().includes(search))
    .map((p) => ({ label: label(p), value: p.id }));
}

const personOptions = computed(() => optionsFor(personFilter.value));
const wishOptions = computed(() =>
  optionsFor(wishFilter.value, personId.value),
);

async function save() {
  if (personId.value === null || !dirty.value) {
    return;
  }
  saving.value = true;
  try {
    await store.updateWishes(personId.value, [
      ...selected.value,
      ...hiddenWishes.value,
    ]);
  } catch {
    // Reported by the store.
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.wishes-dialog__caption {
  color: var(--md3-on-surface-variant);

  font-size: 13px;
}

.wishes-dialog__overview-title {
  margin-bottom: 4px;

  color: var(--md3-on-surface-variant);

  font-size: 12px;
  font-weight: 500;
}

.wishes-dialog__overview {
  max-height: 220px;
  overflow: auto;

  background: var(--md3-surface-container);
}

.wishes-dialog__overview--active {
  background: var(--md3-secondary-container);
  color: var(--md3-on-secondary-container);
}
</style>

<i18n lang="yaml" locale="en">
title: 'Roommate wishes'
subtitle: 'Who wants to share a room with whom.'
fields:
  person: 'Person'
  wishes: 'Wants to share a room with'
wishedBy: 'Wished by {names}'
overview: 'Wishes so far'
action:
  close: 'Close'
  save: 'Save'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Zimmerwünsche'
subtitle: 'Wer mit wem in ein Zimmer möchte.'
fields:
  person: 'Person'
  wishes: 'Möchte ein Zimmer teilen mit'
wishedBy: 'Gewünscht von {names}'
overview: 'Bisherige Wünsche'
action:
  close: 'Schließen'
  save: 'Speichern'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Souhaits de chambre'
subtitle: 'Qui souhaite partager une chambre avec qui.'
fields:
  person: 'Personne'
  wishes: 'Souhaite partager une chambre avec'
wishedBy: 'Souhaité par {names}'
overview: 'Souhaits enregistrés'
action:
  close: 'Fermer'
  save: 'Enregistrer'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Życzenia dotyczące pokoi'
subtitle: 'Kto chce mieszkać z kim w pokoju.'
fields:
  person: 'Osoba'
  wishes: 'Chce dzielić pokój z'
wishedBy: 'Życzenie od: {names}'
overview: 'Dotychczasowe życzenia'
action:
  close: 'Zamknij'
  save: 'Zapisz'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Přání spolubydlících'
subtitle: 'Kdo chce bydlet s kým na pokoji.'
fields:
  person: 'Osoba'
  wishes: 'Chce sdílet pokoj s'
wishedBy: 'Přání od: {names}'
overview: 'Dosavadní přání'
action:
  close: 'Zavřít'
  save: 'Uložit'
</i18n>
