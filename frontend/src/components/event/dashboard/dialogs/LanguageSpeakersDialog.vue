<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="subtitle"
      icon="translate"
      no-form
      @cancel="onDialogCancel"
    >
      <!-- Which languages someone must speak: German and French, say, with
           English left out. One always stays selected. -->
      <template
        v-if="languages.length > 1"
        #pinned
      >
        <div
          class="filters row items-center"
          data-test="bridge-speakers-languages"
        >
          <filter-chip
            v-for="language in languages"
            :key="language"
            clickable
            :active="selected.includes(language)"
            :icon="selected.includes(language) ? 'check' : undefined"
            :disable="selected.includes(language) && selected.length <= 1"
            :data-test="`bridge-speakers-language-${language}`"
            @click="toggle(language)"
          >
            {{ nameOf(language) }}
          </filter-chip>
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
        class="bridge-list"
        data-test="language-skills-bridge-list"
      >
        <q-item
          v-for="person in matches"
          :key="person.id"
          class="bridge-row"
          clickable
          dense
          @click="showDetails(person)"
        >
          <q-item-section
            v-if="multiGroup && helper.group(person)"
            avatar
            class="bridge-flag"
          >
            <country-icon :country="helper.group(person)!" />
          </q-item-section>
          <q-item-section class="overflow-hidden">
            <q-item-label class="ellipsis">
              {{ helper.fullName(person) ?? '—' }}
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-item-label class="bridge-languages">
              {{ spokenNames(person) }}
            </q-item-label>
          </q-item-section>
        </q-item>
      </div>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent, useQuasar } from 'quasar';
import type { Registration } from '@inscriva/common/entities';
import { spokenLanguages } from '@inscriva/common/domain/registration';
import { useLanguageSkills } from '@/composables/languageSkills';
import { useRegistrationHelper } from '@/composables/registrationHelper';
import { useEventDetailsStore } from '@/stores/event-details-store';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import FilterChip from '@/components/common/FilterChip.vue';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import RegistrationDetailsDialog from '@/components/event/table/dialogs/RegistrationDetailsDialog.vue';

const {
  people,
  languages,
  initial = undefined,
} = defineProps<{
  /** Everyone who answered, of the participants or the staff. */
  people: Registration[];
  /** Every language they were asked, in display order. */
  languages: string[];
  /** The languages selected at first; the groups' when not given. */
  initial?: string[] | undefined;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent();
const { t, locale } = useI18n();
const quasar = useQuasar();
const helper = useRegistrationHelper();
const eventDetailsStore = useEventDetailsStore();
const { groupLanguages, nameOf, speaksAll } = useLanguageSkills();

// Kept in display order, so the subtitle reads as the chips do.
const inOrder = (picked: readonly string[]) =>
  languages.filter((language) => picked.includes(language));

// The groups' languages unless told otherwise, as the dashboard counts them.
const selected = ref<string[]>(
  inOrder(initial ?? groupLanguages.value).length > 0
    ? inOrder(initial ?? groupLanguages.value)
    : languages.slice(0, 1),
);

function toggle(language: string): void {
  if (!selected.value.includes(language)) {
    selected.value = inOrder([...selected.value, language]);
  } else if (selected.value.length > 1) {
    selected.value = selected.value.filter((other) => other !== language);
  }
}

const subtitle = computed<string>(() =>
  t('subtitle', {
    languages: new Intl.ListFormat(locale.value, {
      type: 'conjunction',
    }).format(selected.value.map(nameOf)),
  }),
);

const multiGroup = computed<boolean>(
  () => (eventDetailsStore.data?.countries.length ?? 0) > 1,
);

// Every asked language they speak well, not only the selected ones.
function spoken(person: Registration): string[] {
  return spokenLanguages(person.computedData.languageSkills, languages);
}

// Every selected language spoken well; others they speak are listed too.
const matches = computed<Registration[]>(() =>
  people
    .filter((person) => speaksAll(person, selected.value))
    .sort(
      (a, b) =>
        (helper.group(a) ?? '').localeCompare(helper.group(b) ?? '') ||
        (helper.fullName(a) ?? '').localeCompare(
          helper.fullName(b) ?? '',
          locale.value,
        ),
    ),
);

function spokenNames(person: Registration): string {
  return spoken(person).map(nameOf).join(' · ');
}

function showDetails(person: Registration): void {
  quasar.dialog({
    component: RegistrationDetailsDialog,
    componentProps: { registrationId: person.id },
  });
}
</script>

<i18n lang="yaml" locale="en">
title: 'Who speaks what'
subtitle: 'Speak {languages} well'
empty: 'Nobody speaks these languages well yet.'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Wer spricht was'
subtitle: 'Sprechen {languages} mindestens gut'
empty: 'Noch niemand spricht diese Sprachen gut.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Qui parle quoi'
subtitle: 'Parlent bien {languages}'
empty: 'Personne ne parle encore bien ces langues.'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Kto mówi czym'
subtitle: 'Mówią dobrze: {languages}'
empty: 'Nikt jeszcze nie mówi dobrze tymi językami.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Kdo mluví čím'
subtitle: 'Dobře mluví: {languages}'
empty: 'Zatím nikdo nemluví dobře těmito jazyky.'
</i18n>

<style scoped>
.filters {
  gap: 8px;
}

.bridge-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.bridge-row {
  min-height: 44px;
  padding: 4px 16px;
  border-radius: 4px;
  font-size: 0.875rem;
  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface);
}

.bridge-row:first-child {
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
}

.bridge-row:last-child {
  border-bottom-left-radius: 16px;
  border-bottom-right-radius: 16px;
}

.bridge-flag {
  min-width: 0;
  padding-right: 12px;
}

.bridge-languages {
  font-size: 0.8125rem;
  color: var(--md3-on-surface-variant);
}
</style>
