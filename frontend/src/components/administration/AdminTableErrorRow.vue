<template>
  <!-- For a QTable's `bottom-row` slot: a failed load below the rows already
       shown, or in place of a list whose reload failed. -->
  <q-tr>
    <q-td
      :colspan="columns"
      class="text-center q-py-lg"
      data-test="admin-table-error"
    >
      <div class="column items-center q-gutter-y-sm">
        <q-icon
          name="error_outline"
          size="32px"
          color="error"
        />
        <div class="text-body1">
          {{ more ? t('more') : t('list') }}
        </div>
        <div class="text-body2 text-on-surface-variant">{{ error }}</div>
        <m-btn
          :label="t('retry')"
          icon="refresh"
          color="primary"
          rounded
          unelevated
          no-caps
          @click="emit('retry')"
        />
      </div>
    </q-td>
  </q-tr>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';

const {
  error,
  columns,
  more = false,
} = defineProps<{
  error: string;
  columns: number;
  /** Rows are already shown, so only the next ones failed. */
  more?: boolean;
}>();

const emit = defineEmits<{
  retry: [];
}>();

const { t } = useI18n();
</script>

<i18n lang="yaml" locale="en">
list: 'The list could not be loaded'
more: 'More entries could not be loaded'
retry: 'Try again'
</i18n>

<i18n lang="yaml" locale="de">
list: 'Die Liste konnte nicht geladen werden'
more: 'Weitere Einträge konnten nicht geladen werden'
retry: 'Erneut versuchen'
</i18n>

<i18n lang="yaml" locale="fr">
list: "La liste n'a pas pu être chargée"
more: "Les entrées suivantes n'ont pas pu être chargées"
retry: 'Réessayer'
</i18n>

<i18n lang="yaml" locale="pl">
list: 'Nie udało się wczytać listy'
more: 'Nie udało się wczytać kolejnych pozycji'
retry: 'Spróbuj ponownie'
</i18n>

<i18n lang="yaml" locale="cs">
list: 'Seznam se nepodařilo načíst'
more: 'Další položky se nepodařilo načíst'
retry: 'Zkusit znovu'
</i18n>
