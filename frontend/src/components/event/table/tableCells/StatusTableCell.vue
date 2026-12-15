<template>
  <q-icon
    v-if="status === 'WAITLISTED'"
    :size
    color="warning"
    name="hourglass_top"
  />

  <!-- Flagged: the proof wording differed; it needs a careful review. -->
  <q-icon
    v-else-if="status === 'PENDING' && flagged"
    :size
    color="error"
    name="error"
    data-test="status-flagged"
  >
    <q-tooltip>{{ t('flagged') }}</q-tooltip>
  </q-icon>

  <q-icon
    v-else-if="status === 'PENDING'"
    :size
    color="warning"
    name="schedule"
  />

  <q-icon
    v-else-if="status === 'ACCEPTED'"
    :size
    color="positive"
    name="check"
  />

  <q-icon
    v-else
    :size
    color="grey"
    name="question_mark"
  />
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { TableCellProps } from '@/components/event/table/tableCells/TableCellProps';

const { props: cellProps } = defineProps<TableCellProps>();

const { t } = useI18n();

const status = computed(() => {
  return cellProps.value;
});

const flagged = computed<boolean>(() => !!cellProps.row.displayedProofRecords);

const size = computed<string>(() => {
  return cellProps.dense ? 'xs' : 'md';
});
</script>

<style scoped></style>

<i18n lang="yaml" locale="en">
flagged: 'Pending: shown a different proof text, review before accepting'
</i18n>

<i18n lang="yaml" locale="de">
flagged: 'Offen: abweichender Nachweistext angezeigt, vor dem Annehmen prüfen'
</i18n>

<i18n lang="yaml" locale="fr">
flagged: "En attente : texte de preuve affiché différent, à vérifier avant d'accepter"
</i18n>

<i18n lang="yaml" locale="pl">
flagged: 'Oczekuje: wyświetlono inny tekst dowodu, sprawdź przed przyjęciem'
</i18n>

<i18n lang="yaml" locale="cs">
flagged: 'Nevyřízeno: zobrazen jiný text dokladu, před přijetím zkontroluj'
</i18n>
