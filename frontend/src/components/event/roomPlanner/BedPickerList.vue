<template>
  <div class="bed-picker">
    <template v-if="occupantLinked">
      <roommate-group-details
        :person="occupant!"
        compact
      />
      <q-separator />
    </template>

    <q-input
      v-model="filter"
      class="bed-picker__search"
      dense
      borderless
      clearable
      :autofocus="autofocus"
      :placeholder="t('search')"
    >
      <template #prepend>
        <q-icon
          name="search"
          size="20px"
        />
      </template>
    </q-input>

    <q-separator />

    <q-list class="bed-picker__list">
      <template v-if="swapping">
        <q-item
          clickable
          class="bed-picker__back"
          @click="swapping = false"
        >
          <q-item-section avatar>
            <q-icon
              name="arrow_back"
              size="20px"
            />
          </q-item-section>
          <q-item-section>
            <q-item-label>{{ t('swap.title') }}</q-item-label>
            <q-item-label caption>
              {{ t('swap.hint', { name: occupant?.name }) }}
            </q-item-label>
          </q-item-section>
        </q-item>

        <q-separator />

        <template
          v-for="(section, index) in swapSections"
          :key="section.key"
        >
          <q-separator v-if="index > 0" />
          <q-item-label
            v-if="section.key === 'wishes'"
            header
            class="bed-picker__header"
          >
            <q-icon
              name="people"
              color="primary"
              size="16px"
            />
            {{ t('wishes') }}
          </q-item-label>

          <q-item
            v-for="option in section.options"
            :key="option.bedId"
            clickable
            @click="emit('swap', option)"
          >
            <q-item-section avatar>
              <country-icon
                v-if="option.person.group"
                :country="option.person.group"
              />
              <q-icon
                v-else
                name="person"
                size="20px"
              />
            </q-item-section>
            <q-item-section>
              <q-item-label class="row items-center no-wrap">
                <roommate-group-letter
                  :person="option.person"
                  class="q-mr-sm"
                />
                <span class="ellipsis">{{ option.person.name }}</span>
              </q-item-label>
              <q-item-label
                caption
                class="ellipsis"
                :class="{ 'bed-picker__hint': hints.has(option.person.id) }"
              >
                {{ swapCaption(option) }}
              </q-item-label>
            </q-item-section>
            <q-item-section
              v-if="option.person.age !== undefined"
              side
            >
              {{ option.person.age }}
            </q-item-section>
          </q-item>
        </template>

        <div
          v-if="filteredSwapOptions.length === 0"
          class="bed-picker__empty"
        >
          {{ t('noMatch') }}
        </div>
      </template>

      <template v-else>
        <q-item
          v-if="removable"
          clickable
          class="bed-picker__remove"
          @click="emit('clear')"
        >
          <q-item-section avatar>
            <q-icon
              name="person_remove"
              size="20px"
            />
          </q-item-section>
          <q-item-section>
            {{ t('remove') }}
          </q-item-section>
        </q-item>

        <q-item
          v-if="swappable"
          clickable
          @click="startSwap"
        >
          <q-item-section avatar>
            <q-icon
              name="swap_horiz"
              size="20px"
            />
          </q-item-section>
          <q-item-section>
            {{ t('swap.action') }}
          </q-item-section>
        </q-item>

        <q-separator v-if="removable && filteredOptions.length > 0" />

        <template
          v-for="(section, index) in sections"
          :key="section.key"
        >
          <q-separator v-if="index > 0" />
          <q-item-label
            v-if="section.key === 'wishes'"
            header
            class="bed-picker__header"
          >
            <q-icon
              name="people"
              color="primary"
              size="16px"
            />
            {{ t('wishes') }}
          </q-item-label>

          <q-item
            v-for="person in section.people"
            :key="person.id"
            clickable
            @click="emit('select', person)"
          >
            <q-item-section avatar>
              <country-icon
                v-if="person.group"
                :country="person.group"
              />
              <q-icon
                v-else
                name="person"
                size="20px"
              />
            </q-item-section>
            <q-item-section>
              <q-item-label class="ellipsis">
                {{ person.name }}
              </q-item-label>
              <q-item-label
                v-if="hints.has(person.id)"
                caption
                class="bed-picker__hint"
              >
                {{ hints.get(person.id) }}
              </q-item-label>
              <q-item-label
                v-else-if="!person.participant && person.role"
                caption
              >
                {{ roleLabel(person.role) }}
              </q-item-label>
            </q-item-section>
            <q-item-section
              v-if="person.age !== undefined"
              side
            >
              {{ person.age }}
            </q-item-section>
          </q-item>
        </template>

        <div
          v-if="filteredOptions.length === 0 && (filter || !swappable)"
          class="bed-picker__empty"
        >
          {{ t('noMatch') }}
        </div>
      </template>
    </q-list>
  </div>
</template>

<script lang="ts" setup>
import { computed, inject, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import type { PlacedRoommate, Roommate } from '@/types/Room';
import RoommateGroupDetails from '@/components/event/roomPlanner/RoommateGroupDetails.vue';
import RoommateGroupLetter from '@/components/event/roomPlanner/RoommateGroupLetter.vue';
import { ROOMMATE_WISHES } from '@/components/event/roomPlanner/roommateWishes';

const { t } = useI18n();

const {
  options,
  hints = new Map<string, string>(),
  removable = false,
  autofocus = false,
  occupant = null,
  swapOptions = [],
  showGroup = false,
} = defineProps<{
  options: Roommate[];
  /** People linked by a roommate wish, listed first with this caption. */
  hints?: ReadonlyMap<string, string>;
  removable?: boolean;
  autofocus?: boolean;
  /** Who sleeps in the bed now. */
  occupant?: Roommate | null;
  /** Shows the occupant's group above the list: for the phone sheet. */
  showGroup?: boolean;
  /** People in other rooms who could trade beds with the occupant. */
  swapOptions?: PlacedRoommate[];
}>();

const emit = defineEmits<{
  (e: 'select', person: Roommate): void;
  (e: 'clear'): void;
  (e: 'swap', option: PlacedRoommate): void;
}>();

const wishContext = inject(ROOMMATE_WISHES, undefined);

const occupantLinked = computed<boolean>(
  () =>
    showGroup && !!occupant && !!wishContext?.wishes.value.linksOf(occupant.id),
);

const swappable = computed<boolean>(() => removable && swapOptions.length > 0);

const filter = ref<string>('');

const swapping = ref(false);

function startSwap() {
  filter.value = '';
  swapping.value = true;
}

const filteredSwapOptions = computed<PlacedRoommate[]>(() => {
  const needle = filter.value?.trim().toLowerCase();
  return swapOptions.filter(
    (option) => !needle || option.person.name.toLowerCase().includes(needle),
  );
});

// Grouped like the people without a bed: wish-linked first.
const swapSections = computed(() =>
  [
    {
      key: 'wishes',
      options: filteredSwapOptions.value.filter((o) => hints.has(o.person.id)),
    },
    {
      key: 'all',
      options: filteredSwapOptions.value.filter((o) => !hints.has(o.person.id)),
    },
  ].filter((section) => section.options.length > 0),
);

function swapCaption({ person, roomName }: PlacedRoommate): string {
  const hint = hints.get(person.id);
  return hint ? `${roomName} · ${hint}` : roomName;
}

const filteredOptions = computed<Roommate[]>(() => {
  const needle = filter.value?.trim().toLowerCase();
  if (!needle) {
    return options;
  }

  return options.filter((person) => person.name.toLowerCase().includes(needle));
});

const sections = computed(() =>
  [
    {
      key: 'wishes',
      people: filteredOptions.value.filter((p) => hints.has(p.id)),
    },
    {
      key: 'all',
      people: filteredOptions.value.filter((p) => !hints.has(p.id)),
    },
  ].filter((section) => section.people.length > 0),
);

function roleLabel(role: string): string {
  const key = `role.${role}`;
  const translated = t(key);

  return translated === key ? role : translated;
}
</script>

<style scoped>
.bed-picker {
  min-width: 240px;
}

.bed-picker__search {
  padding: 0 16px;
}

.bed-picker__list {
  max-height: 280px;
  overflow: auto;
  padding: 4px 0;
}

.bed-picker__remove {
  color: var(--md3-error);
}

.bed-picker__header {
  display: flex;
  align-items: center;
  gap: 6px;
}

.bed-picker__hint {
  color: var(--md3-primary);
}

.bed-picker__empty {
  padding: 16px;

  color: var(--md3-on-surface-variant);

  font-size: 13px;
  text-align: center;
}
</style>

<i18n lang="yaml" locale="en">
wishes: 'Roommate wishes'
search: 'Search people'
remove: 'Remove from bed'
swap:
  action: 'Swap with someone'
  title: 'Swap with'
  hint: '{name} and the chosen person trade beds'
noMatch: 'No matching people'
role:
  counselor: 'Counselor'
</i18n>

<i18n lang="yaml" locale="de">
wishes: 'Zimmerwünsche'
search: 'Personen suchen'
remove: 'Aus dem Bett entfernen'
swap:
  action: 'Mit jemandem tauschen'
  title: 'Tauschen mit'
  hint: '{name} und die gewählte Person tauschen die Betten'
noMatch: 'Keine passenden Personen'
role:
  counselor: 'Betreuer'
</i18n>

<i18n lang="yaml" locale="fr">
wishes: 'Souhaits de chambre'
search: 'Rechercher des personnes'
remove: 'Retirer du lit'
swap:
  action: "Échanger avec quelqu'un"
  title: 'Échanger avec'
  hint: '{name} et la personne choisie échangent leurs lits'
noMatch: 'Aucune personne correspondante'
role:
  counselor: 'Conseiller'
</i18n>

<i18n lang="yaml" locale="pl">
wishes: 'Życzenia dotyczące pokoju'
search: 'Szukaj osób'
remove: 'Usuń z łóżka'
swap:
  action: 'Zamień z kimś'
  title: 'Zamień z'
  hint: '{name} i wybrana osoba zamienią się łóżkami'
noMatch: 'Brak pasujących osób'
role:
  counselor: 'Opiekun'
</i18n>

<i18n lang="yaml" locale="cs">
wishes: 'Přání spolubydlících'
search: 'Hledat osoby'
remove: 'Odebrat z lůžka'
swap:
  action: 'Prohodit s někým'
  title: 'Prohodit s'
  hint: '{name} a vybraná osoba si prohodí lůžka'
noMatch: 'Žádné odpovídající osoby'
role:
  counselor: 'Vedoucí'
</i18n>
