<template>
  <responsive-dialog
    ref="dialogRef"
    :snap-points="['full']"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="t('subtitle')"
      icon="group_add"
      :width="560"
      no-form
      closable
      @cancel="onDialogCancel"
    >
      <template #pinned>
        <q-select
          :model-value="null"
          :options="searchOptions"
          :placeholder="t('search')"
          emit-value
          map-options
          use-input
          input-debounce="0"
          outlined
          rounded
          dense
          hide-bottom-space
          hide-dropdown-icon
          @filter="(input, update) => update(() => (needle = clean(input)))"
          @update:model-value="jump"
        >
          <template #prepend>
            <q-icon
              name="search"
              size="20px"
            />
          </template>
        </q-select>
        <div
          v-if="queue.length > 0"
          class="wishes__progress q-mt-sm"
        >
          <div class="wishes__progress-label">
            {{
              remaining > 0
                ? t('progress.left', { count: remaining }, remaining)
                : t('progress.done')
            }}
          </div>
          <q-linear-progress
            :value="(queue.length - remaining) / queue.length"
            color="primary"
            track-color="surface-container-highest"
            rounded
            size="4px"
          />
        </div>
      </template>

      <div
        v-if="current"
        class="wishes__person column no-wrap"
      >
        <div class="row items-center no-wrap q-gutter-x-sm">
          <div class="col text-h6 ellipsis">{{ label(current.person) }}</div>
          <q-chip
            v-if="current.review"
            dense
            :icon="current.review === 'reviewed' ? 'check' : undefined"
            :color="reviewColor[current.review][0]"
            :text-color="reviewColor[current.review][1]"
            :label="t(`review.${current.review}`)"
          />
        </div>

        <!-- In the participant's own words, so it reads as a quote. -->
        <figure
          v-if="current.answers.length > 0"
          class="wishes__quote rounded-borders"
        >
          <q-icon
            name="format_quote"
            size="28px"
            class="wishes__quote-mark"
          />
          <blockquote>
            <p
              v-for="(answer, i) in current.answers"
              :key="i"
            >
              {{ answer }}
            </p>
          </blockquote>
          <figcaption>
            {{ t('quoteBy', { name: current.person.name }) }}
          </figcaption>
        </figure>
        <div
          v-else
          class="wishes__muted"
        >
          {{ t('noAnswer') }}
        </div>

        <section class="column no-wrap">
          <div class="wishes__heading">{{ t('linked') }}</div>
          <div
            v-if="current.wishes.length > 0"
            class="wishes__chips row items-center"
          >
            <q-chip
              v-for="person in current.wishes"
              :key="person.id"
              removable
              color="secondary-container"
              text-color="on-secondary-container"
              :disable="saving"
              @remove="remove(person.id)"
            >
              {{ label(person) }}
            </q-chip>
          </div>
          <div
            v-else
            class="wishes__muted q-mb-sm"
          >
            {{ needsReview(current) ? t('nobodyToConfirm') : t('nobody') }}
          </div>

          <template v-if="suggestions.length > 0">
            <div class="wishes__subheading">{{ t('suggestions') }}</div>
            <div class="wishes__chips row items-center">
              <q-chip
                v-for="person in suggestions"
                :key="person.id"
                clickable
                outline
                color="primary"
                icon="add"
                :disable="saving"
                @click="add(person.id)"
              >
                {{ label(person) }}
              </q-chip>
            </div>
          </template>

          <q-select
            :model-value="null"
            :options="addOptions"
            :label="t('action.add')"
            :disable="saving"
            emit-value
            map-options
            use-input
            input-debounce="0"
            outlined
            rounded
            dense
            hide-bottom-space
            @filter="
              (input, update) => update(() => (addNeedle = clean(input)))
            "
            @update:model-value="add"
          >
            <template #prepend>
              <q-icon
                name="person_add"
                size="18px"
              />
            </template>
          </q-select>
        </section>
      </div>

      <div
        v-else
        class="wishes__empty column flex-center text-center"
      >
        <q-icon
          name="task_alt"
          size="48px"
          color="positive"
        />
        <div class="text-subtitle1">{{ t('empty.title') }}</div>
        <div class="text-body2">{{ t('empty.hint') }}</div>
      </div>

      <!-- In the queue: step through it, the main button names what's next.
           On a looked-up person: only the way back, or out. -->
      <template #actions>
        <div class="row items-center no-wrap full-width">
          <template v-if="inQueue">
            <q-btn
              icon="chevron_left"
              flat
              round
              color="on-surface-variant"
              :disable="index <= 0"
              :aria-label="t('action.previous')"
              @click="step(-1)"
            />
            <span class="wishes__position">
              {{ t('position', { index: index + 1, total: queue.length }) }}
            </span>
            <q-btn
              icon="chevron_right"
              flat
              round
              color="on-surface-variant"
              :disable="index >= queue.length - 1"
              :aria-label="t('action.next')"
              @click="step(1)"
            />
          </template>
          <q-space />
          <q-btn
            class="wishes__primary"
            rounded
            unelevated
            no-caps
            color="primary"
            text-color="on-primary"
            :icon="primary === 'review' ? 'chevron_left' : undefined"
            :icon-right="primaryIcon[primary]"
            :label="t(`action.${primary}`, { count: remaining })"
            :loading="saving"
            @click="onPrimary"
          />
        </div>
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { useDialogPluginComponent } from 'quasar';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Roommate } from '@/types/Room';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import { useRoommatePreferenceStore } from '@/stores/roommate-preference-store';
import {
  suggestFromAnswers,
  type AnswerReview,
} from '@/components/event/roomPlanner/roommateWishAnswers';

type Primary = 'confirm' | 'next' | 'review' | 'close';

interface Row {
  person: Roommate;
  answers: string[];
  wishes: Roommate[];
  review: AnswerReview | undefined;
}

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

// Background and text role of each review state's chip.
const reviewColor: Record<AnswerReview, [string, string]> = {
  open: ['secondary-container', 'on-secondary-container'],
  changed: ['tertiary-container', 'on-tertiary-container'],
  reviewed: ['surface-container-high', 'on-surface-variant'],
};
const primaryIcon: Record<Primary, string | undefined> = {
  confirm: 'check',
  next: 'chevron_right',
  review: undefined,
  close: undefined,
};

const byId = computed(() => new Map(people.map((p) => [p.id, p])));

function rowOf(person: Roommate): Row {
  return {
    person,
    answers: store.answersOf(person.id),
    wishes: store.wishesOf(person.id).flatMap((id) => byId.value.get(id) ?? []),
    review: store.reviewOf(person.id),
  };
}

function needsReview(row: Row): boolean {
  return row.review === 'open' || row.review === 'changed';
}

// Fixed when the dialog opens: a confirmed person stays in it, so previous
// and next keep their meaning.
const queue = store.toReview.filter((id) => byId.value.has(id));
const remaining = computed<number>(
  () => queue.filter((id) => store.toReview.includes(id)).length,
);

// A person looked up outside the queue is shown on their own.
const currentId = ref<string | null>(initialPersonId ?? queue[0] ?? null);
const inQueue = computed<boolean>(
  () => !!currentId.value && queue.includes(currentId.value),
);
// Where in the queue a look-up left off.
const queuePlace = ref<string | null>(inQueue.value ? currentId.value : null);

const index = computed<number>(() =>
  currentId.value ? queue.indexOf(currentId.value) : -1,
);
const current = computed<Row | undefined>(() => {
  const person = currentId.value ? byId.value.get(currentId.value) : null;
  return person ? rowOf(person) : undefined;
});

const primary = computed<Primary>(() => {
  if (current.value && needsReview(current.value)) {
    return 'confirm';
  }
  if (inQueue.value) {
    return index.value < queue.length - 1 ? 'next' : 'close';
  }
  return current.value && remaining.value > 0 ? 'review' : 'close';
});

function onPrimary() {
  switch (primary.value) {
    case 'confirm':
      void confirm();
      break;
    case 'next':
      step(1);
      break;
    case 'review':
      backToQueue();
      break;
    case 'close':
      onDialogOK();
  }
}

function step(by: number) {
  currentId.value = queue[index.value + by] ?? currentId.value;
}

function isOpen(id: string): boolean {
  return store.toReview.includes(id);
}

function backToQueue() {
  const place = queuePlace.value;
  currentId.value =
    place && isOpen(place)
      ? place
      : nextOpen(place ? queue.indexOf(place) : -1);
}

// The next one still open after position `from`, wrapping around.
function nextOpen(from: number): string | null {
  const rest = [...queue.slice(from + 1), ...queue.slice(0, from + 1)];
  return rest.find(isOpen) ?? null;
}

function advance() {
  if (inQueue.value) {
    currentId.value = nextOpen(index.value);
  }
}

const needle = ref('');
const searchOptions = computed(() =>
  people
    .filter((p) => !needle.value || p.name.toLowerCase().includes(needle.value))
    .map((p) => ({ label: label(p), value: p.id })),
);

function jump(id: string | null) {
  if (!id) {
    return;
  }
  if (inQueue.value) {
    queuePlace.value = currentId.value;
  }
  currentId.value = id;
}

function label(person: Roommate): string {
  return person.age === undefined
    ? person.name
    : `${person.name} (${person.age})`;
}

function clean(input: string): string {
  return input.toLowerCase().trim();
}

function unlinked(row: Row): Roommate[] {
  return people.filter(
    (p) => p.id !== row.person.id && !row.wishes.some((w) => w.id === p.id),
  );
}

const suggestions = computed<Roommate[]>(() =>
  current.value && current.value.answers.length > 0
    ? suggestFromAnswers(current.value.answers, unlinked(current.value))
    : [],
);

const addNeedle = ref('');
const addOptions = computed(() =>
  current.value
    ? unlinked(current.value)
        .filter(
          (p) =>
            !addNeedle.value || p.name.toLowerCase().includes(addNeedle.value),
        )
        .map((p) => ({ label: label(p), value: p.id }))
    : [],
);

const saving = ref(false);

// Every change is saved at once, and marks the answers as read.
async function save(wishes: string[]): Promise<boolean> {
  const id = currentId.value;
  if (!id) {
    return false;
  }
  // Wishes for people who aren't accepted (any more) aren't shown, but stay.
  const hidden = store.wishesOf(id).filter((other) => !byId.value.has(other));

  saving.value = true;
  try {
    await store.saveWishes(id, [...hidden, ...wishes]);
    return true;
  } catch {
    // Reported by the store.
    return false;
  } finally {
    saving.value = false;
  }
}

function linkedIds(): string[] {
  return current.value?.wishes.map((p) => p.id) ?? [];
}

function add(id: string | null) {
  if (id) {
    void save([...linkedIds(), id]);
  }
}

function remove(id: string) {
  void save(linkedIds().filter((other) => other !== id));
}

async function confirm() {
  if (await save(linkedIds())) {
    advance();
  }
}
</script>

<style scoped>
.wishes__progress-label {
  margin-bottom: 4px;

  color: var(--md3-on-surface-variant);

  font-size: 13px;
}

.wishes__person {
  gap: 16px;
}

/* A steady height, so the dialog doesn't jump between people. */
@media (min-width: 600px) {
  .wishes__person {
    min-height: 360px;
  }
}

.wishes__quote {
  position: relative;
  margin: 0;
  padding: 12px 16px 12px 48px;

  /* A tint, since the dialog itself is drawn in a surface container. */
  background: rgba(var(--md3-primary-rgb), 0.08);
}

.wishes__quote-mark {
  position: absolute;
  top: 8px;
  left: 12px;

  color: var(--md3-primary);
}

.wishes__quote blockquote {
  margin: 0;
}

.wishes__quote p {
  margin: 0;

  font-size: 16px;
  font-style: italic;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.wishes__quote p + p {
  margin-top: 8px;
}

.wishes__quote figcaption {
  margin-top: 8px;

  color: var(--md3-on-surface-variant);

  font-size: 13px;
}

.wishes__heading {
  margin-bottom: 8px;

  color: var(--md3-on-surface-variant);

  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.wishes__subheading {
  margin-bottom: 4px;

  color: var(--md3-on-surface-variant);

  font-size: 13px;
}

.wishes__muted {
  color: var(--md3-on-surface-variant);
}

.wishes__chips {
  gap: 6px;
  margin-bottom: 12px;
}

.wishes__chips :deep(.q-chip) {
  margin: 0;
}

.wishes__position {
  min-width: 56px;

  color: var(--md3-on-surface-variant);

  font-size: 13px;
  text-align: center;
  white-space: nowrap;
}

/* Wide enough for every label, so it doesn't change size between people. */
.wishes__primary {
  min-width: 120px;
}

.wishes__empty {
  gap: 12px;
  min-height: 240px;

  color: var(--md3-on-surface-variant);
}
</style>

<i18n lang="yaml" locale="en">
title: 'Roommate wishes'
subtitle: 'Link the people each participant wants to share a room with. Changes are saved right away.'
search: 'Jump to a person'
quoteBy: '— {name}, in the registration form'
noAnswer: 'No roommate wish in the registration form.'
linked: 'Wants to share a room with'
nobody: 'Nobody yet.'
nobodyToConfirm: 'Nobody linked. Confirm if the answer names no one to link.'
suggestions: 'Named in the answer — tap to link:'
position: '{index} of {total}'
review:
  open: 'New'
  changed: 'Answer changed'
  reviewed: 'Reviewed'
empty:
  title: 'All answers are reviewed'
  hint: 'Search above to look up anyone.'
progress:
  left: 'One answer left to review | {count} answers left to review'
  done: 'All answers reviewed'
action:
  add: 'Link someone else'
  confirm: 'Confirm'
  next: 'Next'
  review: 'Back to review ({count})'
  close: 'Close'
  previous: 'Previous'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Zimmerwünsche'
subtitle: 'Verknüpfe, mit wem die Teilnehmenden ein Zimmer teilen möchten. Änderungen werden sofort gespeichert.'
search: 'Zu Person springen'
quoteBy: '— {name}, im Anmeldeformular'
noAnswer: 'Kein Zimmerwunsch im Anmeldeformular.'
linked: 'Möchte ein Zimmer teilen mit'
nobody: 'Noch niemandem.'
nobodyToConfirm: 'Niemand verknüpft. Bestätige, wenn die Antwort niemanden zum Verknüpfen nennt.'
suggestions: 'In der Antwort genannt – zum Verknüpfen antippen:'
position: '{index} von {total}'
review:
  open: 'Neu'
  changed: 'Antwort geändert'
  reviewed: 'Geprüft'
empty:
  title: 'Alle Antworten sind geprüft'
  hint: 'Über die Suche oben findest du jede Person.'
progress:
  left: 'Noch eine Antwort zu prüfen | Noch {count} Antworten zu prüfen'
  done: 'Alle Antworten geprüft'
action:
  add: 'Weitere Person verknüpfen'
  confirm: 'Bestätigen'
  next: 'Weiter'
  review: 'Zurück zur Prüfung ({count})'
  close: 'Schließen'
  previous: 'Zurück'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Souhaits de chambre'
subtitle: 'Reliez les personnes avec qui chaque participant souhaite partager une chambre. Les modifications sont enregistrées immédiatement.'
search: 'Aller à une personne'
quoteBy: '— {name}, dans le formulaire d’inscription'
noAnswer: 'Aucun souhait de chambre dans le formulaire d’inscription.'
linked: 'Souhaite partager une chambre avec'
nobody: 'Personne pour l’instant.'
nobodyToConfirm: 'Personne n’est relié. Confirmez si la réponse ne nomme personne à relier.'
suggestions: 'Cités dans la réponse — touchez pour relier :'
position: '{index} sur {total}'
review:
  open: 'Nouveau'
  changed: 'Réponse modifiée'
  reviewed: 'Vérifié'
empty:
  title: 'Toutes les réponses sont vérifiées'
  hint: 'Utilisez la recherche ci-dessus pour retrouver une personne.'
progress:
  left: 'Encore une réponse à vérifier | Encore {count} réponses à vérifier'
  done: 'Toutes les réponses sont vérifiées'
action:
  add: 'Relier une autre personne'
  confirm: 'Confirmer'
  next: 'Suivant'
  review: 'Retour à la vérification ({count})'
  close: 'Fermer'
  previous: 'Précédent'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Życzenia dotyczące pokoi'
subtitle: 'Powiąż osoby, z którymi uczestnicy chcą dzielić pokój. Zmiany są zapisywane od razu.'
search: 'Przejdź do osoby'
quoteBy: '— {name}, w formularzu zgłoszeniowym'
noAnswer: 'Brak życzenia dotyczącego pokoju w formularzu zgłoszeniowym.'
linked: 'Chce dzielić pokój z'
nobody: 'Na razie z nikim.'
nobodyToConfirm: 'Nikt nie jest powiązany. Potwierdź, jeśli odpowiedź nie wymienia nikogo do powiązania.'
suggestions: 'Wymienieni w odpowiedzi — dotknij, aby powiązać:'
position: '{index} z {total}'
review:
  open: 'Nowe'
  changed: 'Odpowiedź zmieniona'
  reviewed: 'Sprawdzone'
empty:
  title: 'Wszystkie odpowiedzi są sprawdzone'
  hint: 'Użyj wyszukiwarki powyżej, aby znaleźć dowolną osobę.'
progress:
  left: 'Odpowiedzi do sprawdzenia: {count}'
  done: 'Wszystkie odpowiedzi sprawdzone'
action:
  add: 'Powiąż inną osobę'
  confirm: 'Potwierdź'
  next: 'Dalej'
  review: 'Wróć do sprawdzania ({count})'
  close: 'Zamknij'
  previous: 'Wstecz'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Přání spolubydlících'
subtitle: 'Propojte, s kým chtějí účastníci sdílet pokoj. Změny se ukládají hned.'
search: 'Přejít na osobu'
quoteBy: '— {name}, v přihlašovacím formuláři'
noAnswer: 'Žádné přání spolubydlícího v přihlašovacím formuláři.'
linked: 'Chce sdílet pokoj s'
nobody: 'Zatím s nikým.'
nobodyToConfirm: 'Nikdo není propojen. Potvrďte, pokud odpověď nikoho k propojení nejmenuje.'
suggestions: 'Zmínění v odpovědi — klepnutím propojíte:'
position: '{index} z {total}'
review:
  open: 'Nové'
  changed: 'Odpověď změněna'
  reviewed: 'Zkontrolováno'
empty:
  title: 'Všechny odpovědi jsou zkontrolované'
  hint: 'Kohokoli najdete pomocí hledání nahoře.'
progress:
  left: 'Zbývá zkontrolovat odpovědi: {count}'
  done: 'Všechny odpovědi zkontrolovány'
action:
  add: 'Propojit další osobu'
  confirm: 'Potvrdit'
  next: 'Další'
  review: 'Zpět ke kontrole ({count})'
  close: 'Zavřít'
  previous: 'Předchozí'
</i18n>
