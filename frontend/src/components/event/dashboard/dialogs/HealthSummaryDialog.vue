<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="t('subtitle', people.length)"
      :width="640"
      icon="health_and_safety"
      no-form
      @cancel="onDialogCancel"
    >
      <template #pinned>
        <div class="pinned column no-wrap">
          <q-input
            v-model="search"
            :placeholder="t('search')"
            data-test="health-summary-search"
            clearable
            outlined
            rounded
            dense
          >
            <template #prepend>
              <q-icon name="search" />
            </template>
          </q-input>

          <!-- The form's own questions: one may cover several topics, so
               nothing here is counted by topic. -->
          <div
            v-if="questions.length > 1"
            class="filters row no-wrap"
            data-test="health-summary-filters"
          >
            <filter-chip
              :active="selected === null"
              :icon="selected === null ? 'check' : undefined"
              clickable
              @click="selected = null"
            >
              {{ t('all') }}
            </filter-chip>
            <filter-chip
              v-for="question in questions"
              :key="question.key"
              :active="selected === question.key"
              :icon="selected === question.key ? 'check' : undefined"
              :data-test="`health-summary-filter-${question.key}`"
              clickable
              @click="selected = question.key"
            >
              <span class="filter-label ellipsis">{{ question.title }}</span>
              <span class="filter-count">{{ question.count }}</span>
            </filter-chip>
          </div>
        </div>
      </template>

      <div
        v-if="matches.length === 0"
        class="text-body2 text-on-surface-variant q-py-md text-center"
      >
        {{ t('empty') }}
      </div>
      <div
        v-else
        class="person-list"
      >
        <div
          v-for="person in matches"
          :key="person.id"
          class="person"
          :data-test="`health-summary-${person.id}`"
        >
          <q-item
            :aria-expanded="opened.has(person.id)"
            class="person__row"
            clickable
            @click="toggle(person.id)"
          >
            <q-item-section
              v-if="multiGroup && person.group"
              avatar
              class="person__flag"
            >
              <country-icon :country="person.group" />
            </q-item-section>
            <q-item-section class="overflow-hidden">
              <q-item-label class="person__name ellipsis">
                {{ person.name ?? t('unnamed') }}
                <span
                  v-if="person.room"
                  class="person__room"
                >
                  <q-icon
                    :aria-label="t('room')"
                    name="bed"
                    size="14px"
                  />
                  {{ person.room }}
                </span>
              </q-item-label>
              <q-item-label
                v-if="!opened.has(person.id)"
                class="person__summary ellipsis"
              >
                {{
                  shownAnswers(person)
                    .map(({ answer }) => answer)
                    .join(' · ')
                }}
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-icon
                name="expand_more"
                class="person__chevron"
                :class="{ 'person__chevron--open': opened.has(person.id) }"
              />
            </q-item-section>
          </q-item>

          <dl
            v-if="opened.has(person.id)"
            class="answers"
          >
            <template
              v-for="answer in shownAnswers(person)"
              :key="answer.key"
            >
              <dt>{{ answer.question }}</dt>
              <dd>{{ answer.answer }}</dd>
            </template>
          </dl>
        </div>
      </div>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import type { EventDetails } from '@inscriva/common/entities';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import FilterChip from '@/components/common/FilterChip.vue';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import type { HealthAnswer } from '@/components/event/dashboard/healthAnswers';
import {
  type HealthPerson,
  useHealthSummary,
} from '@/components/event/dashboard/healthSummary';

const { event } = defineProps<{
  event: Pick<EventDetails, 'form' | 'countries'>;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent();
const { t, locale } = useI18n();

// Read live, so answers changed meanwhile show while the panel is open.
const people = useHealthSummary(() => event);

const multiGroup = computed<boolean>(() => event.countries.length > 1);

const search = ref<string | null>('');
const selected = ref<string | null>(null);
const opened = reactive(new Set<string>());

// Only questions someone answered, so no filter ever reads "0".
const questions = computed<{ key: string; title: string; count: number }[]>(
  () => {
    const byKey = new Map<string, { title: string; count: number }>();
    for (const person of people.value) {
      for (const key of new Set(person.answers.map((answer) => answer.key))) {
        const answer = person.answers.find((other) => other.key === key)!;
        const entry = byKey.get(key) ?? { title: answer.question, count: 0 };
        entry.count++;
        byKey.set(key, entry);
      }
    }
    return [...byKey].map(([key, entry]) => ({ key, ...entry }));
  },
);

function shownAnswers(person: HealthPerson): HealthAnswer[] {
  return selected.value === null
    ? person.answers
    : person.answers.filter((answer) => answer.key === selected.value);
}

const matches = computed<HealthPerson[]>(() => {
  const needle = (search.value ?? '').trim().toLocaleLowerCase(locale.value);
  return people.value.filter(
    (person) =>
      shownAnswers(person).length > 0 &&
      (!needle ||
        [person.name, person.room].some((text) =>
          text?.toLocaleLowerCase(locale.value).includes(needle),
        )),
  );
});

function toggle(id: string) {
  if (!opened.delete(id)) {
    opened.add(id);
  }
}
</script>

<style scoped>
.pinned {
  gap: 12px;
}

/* One line that scrolls sideways on phones, however many questions. */
.filters {
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
}

.filter-label {
  max-width: 200px;
}

.filter-count {
  margin-left: 6px;
  opacity: 0.8;
}

.person-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.person {
  border-radius: 4px;
  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface);
}

.person:first-child {
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
}

.person:last-child {
  border-bottom-left-radius: 16px;
  border-bottom-right-radius: 16px;
}

.person__row {
  min-height: 52px;
  padding: 6px 16px;
  border-radius: inherit;
}

.person__flag {
  min-width: 0;
  padding-right: 12px;
}

.person__name {
  font-size: 0.875rem;
  font-weight: 600;
}

.person__room {
  margin-left: 8px;
  color: var(--md3-on-surface-variant);
  font-weight: 400;
}

.person__summary {
  color: var(--md3-on-surface-variant);
  font-size: 0.8125rem;
}

.person__chevron {
  color: var(--md3-on-surface-variant);
  transition: transform 200ms ease;
}

.person__chevron--open {
  transform: rotate(180deg);
}

.answers {
  display: grid;
  grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
  gap: 4px 16px;
  margin: 0;
  padding: 0 16px 12px;
  font-size: 0.8125rem;
}

.answers dt {
  color: var(--md3-on-surface-variant);
}

.answers dd {
  margin: 0;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

/* Phones: each answer under its question. */
@media (max-width: 599px) {
  .answers {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }

  .answers dd + dt {
    margin-top: 8px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .person__chevron {
    transition: none;
  }
}
</style>

<i18n lang="yaml" locale="en">
title: 'Health summary'
subtitle: '{n} person with details | {n} people with details'
search: 'Search by name or room'
all: 'All'
empty: 'Nobody matches.'
unnamed: 'Unnamed'
room: 'Room'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Gesundheitsübersicht'
subtitle: '{n} Person mit Angaben | {n} Personen mit Angaben'
search: 'Nach Name oder Zimmer suchen'
all: 'Alle'
empty: 'Niemand passt.'
unnamed: 'Ohne Namen'
room: 'Zimmer'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Résumé santé'
subtitle: '{n} personne concernée | {n} personnes concernées'
search: 'Rechercher par nom ou chambre'
all: 'Tout'
empty: 'Personne ne correspond.'
unnamed: 'Sans nom'
room: 'Chambre'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Podsumowanie zdrowotne'
subtitle: 'Osoby z informacjami: {n}'
search: 'Szukaj po nazwisku lub pokoju'
all: 'Wszystko'
empty: 'Nikt nie pasuje.'
unnamed: 'Bez nazwy'
room: 'Pokój'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Zdravotní přehled'
subtitle: 'Osoby s údaji: {n}'
search: 'Hledat podle jména nebo pokoje'
all: 'Vše'
empty: 'Nikdo neodpovídá.'
unnamed: 'Bez jména'
room: 'Pokoj'
</i18n>
