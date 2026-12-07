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
      <!-- Which languages count: the groups' at first; English, say, can be
           left out of a French-German event. Two stay, or no one bridges. -->
      <template
        v-if="languages.length > 2"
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
            :disable="selected.includes(language) && selected.length <= 2"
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
import { spokenLanguages } from '@inscriva/common/utils';
import { useLanguageSkills } from '@/composables/languageSkills';
import { useRegistrationHelper } from '@/composables/registrationHelper';
import { useEventDetailsStore } from '@/stores/event-details-store';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import FilterChip from '@/components/common/FilterChip.vue';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import RegistrationDetailsDialog from '@/components/event/table/dialogs/RegistrationDetailsDialog.vue';

const { people, languages } = defineProps<{
  /** Everyone who answered, of the participants or the staff. */
  people: Registration[];
  /** Every language they were asked, in display order. */
  languages: string[];
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent();
const { t, locale } = useI18n();
const quasar = useQuasar();
const helper = useRegistrationHelper();
const eventDetailsStore = useEventDetailsStore();
const { groupLanguages, nameOf } = useLanguageSkills();

// The groups' languages to begin with, as the count on the dashboard has it.
const ownLanguages = languages.filter((language) =>
  groupLanguages.value.includes(language),
);
const selected = ref<string[]>(
  ownLanguages.length >= 2 ? ownLanguages : [...languages],
);

function toggle(language: string): void {
  if (!selected.value.includes(language)) {
    // Kept in display order, so the subtitle reads as the chips do.
    selected.value = languages.filter(
      (other) => other === language || selected.value.includes(other),
    );
  } else if (selected.value.length > 2) {
    selected.value = selected.value.filter((other) => other !== language);
  }
}

const subtitle = computed<string>(() => {
  const names = selected.value.map(nameOf);
  if (names.length === 2) {
    return t('subtitle.both', { first: names[0], second: names[1] });
  }
  return t('subtitle.any', {
    languages: new Intl.ListFormat(locale.value, {
      type: 'conjunction',
    }).format(names),
  });
});

const multiGroup = computed<boolean>(
  () => (eventDetailsStore.data?.countries.length ?? 0) > 1,
);

function spoken(person: Registration): string[] {
  return spokenLanguages(person.computedData.languageSkills, selected.value);
}

// Two of the selected languages spoken well: with two selected, both.
const matches = computed<Registration[]>(() =>
  people
    .filter((person) => spoken(person).length >= 2)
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
title: 'Bridge speakers'
subtitle:
  both: 'Speak {first} and {second} well'
  any: 'Speak at least two of {languages} well'
empty: 'Nobody speaks these languages well enough yet.'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Mehrsprachige'
subtitle:
  both: 'Sprechen {first} und {second} gut'
  any: 'Sprechen mindestens zwei von {languages} gut'
empty: 'Noch niemand spricht diese Sprachen gut genug.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Personnes relais'
subtitle:
  both: 'Parlent bien {first} et {second}'
  any: 'Parlent bien au moins deux langues parmi {languages}'
empty: 'Personne ne parle encore assez bien ces langues.'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Osoby łączące'
subtitle:
  both: 'Dobrze mówią w językach: {first} i {second}'
  any: 'Dobrze mówią co najmniej dwoma z języków: {languages}'
empty: 'Nikt jeszcze nie mówi tymi językami wystarczająco dobrze.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Zprostředkovatelé'
subtitle:
  both: 'Dobře mluví jazyky {first} a {second}'
  any: 'Dobře mluví alespoň dvěma z jazyků {languages}'
empty: 'Zatím nikdo nemluví těmito jazyky dost dobře.'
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
