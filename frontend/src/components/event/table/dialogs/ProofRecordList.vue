<template>
  <!-- The questions kept as proof. With `displayed`, each record whose
       wording the registrant's browser showed differently carries that
       wording too. -->
  <div class="column q-gutter-y-md">
    <section
      v-for="{ path, record, shown, differs } in entries"
      :key="path"
      class="proof-record rounded-lg q-pa-md"
      :class="{ 'proof-record--differs': differs }"
      data-test="proof-record"
    >
      <div
        v-if="differs"
        class="text-caption text-weight-medium text-error row items-center no-wrap q-mb-xs"
      >
        <q-icon
          name="error"
          class="q-mr-xs"
        />
        {{ t('differs') }}
      </div>

      <template v-if="record">
        <proof-wording :wording="record" />

        <div class="q-mt-sm">
          <div
            v-if="record.sensitive"
            class="text-body2 text-on-surface-variant row items-center no-wrap"
          >
            <q-icon
              name="lock"
              class="q-mr-sm"
            />
            {{ t('sensitive') }}
          </div>
          <!-- Kept before answers were: only consents given were. -->
          <div
            v-else-if="!record.answer"
            class="text-body2 text-on-surface-variant"
          >
            {{ t('legacy') }}
          </div>
          <div
            v-else-if="!record.answer.length"
            class="text-body2 text-on-surface-variant"
          >
            {{ t('unanswered') }}
          </div>
          <div
            v-for="(line, index) in record.answer"
            v-else
            :key="index"
            class="text-body2 proof-text"
          >
            <span
              v-if="line.label"
              class="text-weight-medium"
            >
              {{ line.label }}:
            </span>
            {{ line.value }}
          </div>
        </div>
      </template>
      <div
        v-else
        class="text-body2 text-on-surface-variant"
      >
        {{ t('notSaved') }}
      </div>

      <div
        v-if="differs"
        class="proof-shown rounded-md q-pa-sm q-mt-sm"
        data-test="proof-record-shown"
      >
        <div class="text-caption text-weight-medium q-mb-xs">
          {{ t('shown') }}
        </div>
        <proof-wording
          v-if="shown"
          :wording="shown"
        />
        <div
          v-else
          class="text-body2"
        >
          {{ t('notShown') }}
        </div>
      </div>
    </section>
  </div>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ProofRecords, ProofWordings } from '@inscriva/common/entities';
import {
  differingProofPaths,
  proofWordings,
} from '@inscriva/common/domain/registration';
import ProofWording from '@/components/event/table/dialogs/ProofWording.vue';

const { records, displayed = null } = defineProps<{
  records: ProofRecords;
  displayed?: ProofWordings | null;
}>();

const { t } = useI18n();

const entries = computed(() => {
  const differing = new Set(
    displayed ? differingProofPaths(proofWordings(records), displayed) : [],
  );
  // The saved order, then what only the browser showed.
  const paths = [
    ...Object.keys(records),
    ...[...differing].filter((path) => !(path in records)),
  ];

  return paths.map((path) => ({
    path,
    record: records[path],
    shown: displayed?.[path],
    differs: differing.has(path),
  }));
});
</script>

<style scoped>
.proof-record {
  background: var(--md3-surface-container-high);
}

.proof-record--differs {
  outline: 2px solid var(--md3-error);
}

.proof-shown {
  background: var(--md3-error-container);
  color: var(--md3-on-error-container);
}

.proof-text {
  white-space: pre-line;
  overflow-wrap: anywhere;
}
</style>

<i18n lang="yaml" locale="en">
sensitive: 'Sensitive answer: not kept'
unanswered: 'Not answered'
legacy: 'Consent given (kept before answers were recorded)'
differs: 'Shown differently to the registrant'
shown: "As the registrant's browser showed it:"
notShown: 'Not shown'
notSaved: 'Not part of the saved form'
</i18n>

<i18n lang="yaml" locale="de">
sensitive: 'Sensible Antwort: nicht gespeichert'
unanswered: 'Nicht beantwortet'
legacy: 'Einwilligung erteilt (gespeichert, bevor Antworten erfasst wurden)'
differs: 'Der angemeldeten Person anders angezeigt'
shown: 'So hat der Browser der angemeldeten Person sie angezeigt:'
notShown: 'Nicht angezeigt'
notSaved: 'Nicht Teil des gespeicherten Formulars'
</i18n>

<i18n lang="yaml" locale="fr">
sensitive: 'Réponse sensible : non conservée'
unanswered: 'Sans réponse'
legacy: "Consentement donné (conservé avant l'enregistrement des réponses)"
differs: 'Affichée autrement à la personne inscrite'
shown: "Telle que le navigateur de la personne inscrite l'a affichée :"
notShown: 'Non affichée'
notSaved: 'Ne fait pas partie du formulaire enregistré'
</i18n>

<i18n lang="yaml" locale="pl">
sensitive: 'Odpowiedź wrażliwa: nie zachowano'
unanswered: 'Bez odpowiedzi'
legacy: 'Zgoda udzielona (zachowana, zanim zapisywano odpowiedzi)'
differs: 'Wyświetlone inaczej osobie zgłaszającej'
shown: 'Tak, jak wyświetliła je przeglądarka osoby zgłaszającej:'
notShown: 'Nie wyświetlono'
notSaved: 'Nie jest częścią zapisanego formularza'
</i18n>

<i18n lang="yaml" locale="cs">
sensitive: 'Citlivá odpověď: neuloženo'
unanswered: 'Bez odpovědi'
legacy: 'Souhlas udělen (uloženo dříve, než se ukládaly odpovědi)'
differs: 'Přihlášené osobě zobrazeno jinak'
shown: 'Jak ji zobrazil prohlížeč přihlášené osoby:'
notShown: 'Nezobrazeno'
notSaved: 'Není součástí uloženého formuláře'
</i18n>
