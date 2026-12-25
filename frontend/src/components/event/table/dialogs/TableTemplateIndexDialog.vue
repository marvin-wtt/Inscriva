<template>
  <q-dialog
    ref="dialogRef"
    persistent
    @hide="onDialogHide"
  >
    <q-card class="q-dialog-plugin q-pb-none">
      <q-card-section class="row items-center no-wrap q-pr-sm">
        <div class="text-h6 col">{{ t('title') }}</div>
        <!-- Answers no template shows are found only in each registration's
             form data. A hint, not a fault, so out of the list's way. -->
        <q-btn
          v-if="uncovered.length > 0"
          icon="info"
          flat
          round
          dense
          :aria-label="t('uncovered.label', uncovered.length)"
          data-test="uncovered-questions"
        >
          <q-badge
            :label="uncovered.length"
            color="secondary"
            rounded
            floating
          />
          <q-tooltip>{{ t('uncovered.label', uncovered.length) }}</q-tooltip>
          <q-menu
            anchor="bottom right"
            self="top right"
            class="rounded-lg"
          >
            <div class="uncovered q-pa-md">
              <div class="text-subtitle2">
                {{ t('uncovered.label', uncovered.length) }}
              </div>
              <div class="text-caption uncovered-muted">
                {{ t('uncovered.caption') }}
              </div>
              <!-- Grouped by the form's page, so each title is shown once. -->
              <div
                v-for="group in uncoveredGroups"
                :key="group.title"
                class="q-mt-md"
                data-test="uncovered-questions-list"
              >
                <div
                  v-if="group.title"
                  class="text-overline uncovered-muted"
                >
                  {{ group.title }}
                </div>
                <ul class="uncovered-list text-body2">
                  <li
                    v-for="question in group.questions"
                    :key="question.path"
                  >
                    {{ question.label }}
                  </li>
                </ul>
              </div>
            </div>
          </q-menu>
        </q-btn>
        <!-- Rarely changed, so out of the way: the team's own fields, and the
             generated table of every answer, which isn't a template of its
             own. -->
        <q-btn
          icon="more_vert"
          flat
          round
          dense
          data-test="table-templates-menu"
        >
          <q-badge
            v-if="review.isPending"
            color="warning"
            rounded
            floating
            data-test="internal-fields-review-badge"
          />
          <q-tooltip>{{ t('action.more') }}</q-tooltip>
          <q-menu>
            <q-list style="max-width: 320px">
              <q-item
                v-if="can('event.edit')"
                v-close-popup
                clickable
                data-test="internal-fields-open"
                @click="openInternalFields"
              >
                <q-item-section>
                  <q-item-label>{{ gt('internalFields.title') }}</q-item-label>
                  <q-item-label caption>
                    {{
                      review.isPending
                        ? gt('internalFields.review.hint')
                        : gt('internalFields.subtitle')
                    }}
                  </q-item-label>
                </q-item-section>
                <q-item-section
                  v-if="review.isPending"
                  side
                >
                  <q-icon
                    name="warning"
                    color="warning"
                    size="sm"
                  />
                </q-item-section>
              </q-item>
              <q-item
                tag="label"
                :disable="!can('event.table_templates.edit')"
              >
                <q-item-section>
                  <q-item-label>{{ t('plain.label') }}</q-item-label>
                  <q-item-label caption>{{ t('plain.caption') }}</q-item-label>
                </q-item-section>
                <q-item-section side>
                  <q-toggle
                    v-model="showPlain"
                    :disable="!can('event.table_templates.edit')"
                    data-test="show-plain-template"
                  />
                </q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>
      </q-card-section>

      <q-card-section class="q-pt-none">
        <sortable-list
          v-slot="slotProps"
          v-model="modifiedTemplates"
          :addable="can('event.table_templates.create')"
          :editable="can('event.table_templates.edit')"
          :sortable="can('event.table_templates.edit')"
          :deletable="can('event.table_templates.delete')"
          bordered
          separator
          @add="addTemplate"
          @edit="(item) => editTemplate(item)"
        >
          <q-item-section>
            {{ to(slotProps.item.title) }}
          </q-item-section>
          <q-item-section
            v-if="issueCount(slotProps.item) > 0"
            side
          >
            <q-icon
              name="warning"
              color="warning"
              :data-test="`template-issues-${slotProps.item.id}`"
            >
              <q-tooltip>
                {{ t('issues', issueCount(slotProps.item)) }}
              </q-tooltip>
            </q-icon>
          </q-item-section>
        </sortable-list>
      </q-card-section>

      <!-- buttons example -->
      <q-card-actions align="right">
        <q-btn
          color="primary"
          :label="t('action.cancel')"
          outline
          rounded
          @click="onDialogCancel"
        />
        <q-btn
          color="primary"
          :label="t('action.ok')"
          rounded
          @click="onOKClick"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script lang="ts" setup>
import { useDialogPluginComponent, useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { untranslated } from '@inscriva/common/utils';
import type {
  EventDetails,
  Registration,
  TableTemplate,
} from '@inscriva/common/entities';
import TableTemplateEditDialog from '@/components/event/table/dialogs/TableTemplateEditDialog.vue';
import InternalFieldsDialog from '@/components/event/internalFields/InternalFieldsDialog.vue';
import SortableList from '@/components/common/SortableList.vue';
import { computed, ref, toRaw, watch } from 'vue';
import {
  internalFieldPath,
  TableTemplateReferenceChecker,
  uncoveredQuestions,
} from '@inscriva/common/form';
import { storeToRefs } from 'pinia';
import { useInternalFieldReviewStore } from '@/stores/internal-field-review-store';
import { useInternalFieldStore } from '@/stores/internal-field-store';
import { usePermissions } from '@/composables/permissions';
import { deepToRaw } from '@/utils/deepToRaw';
import type { TableTemplateIndexResult } from '@/components/event/table/TableTemplateIndexResult';

const { event, templates, registrations, showPlainTemplate } = defineProps<{
  templates: TableTemplate[];
  event: EventDetails;
  registrations?: Registration[];
  showPlainTemplate: boolean;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const quasar = useQuasar();
const { t, locale } = useI18n();
const { t: gt } = useI18n({ useScope: 'global' });
const { to } = useObjectTranslation();
const { can } = usePermissions();

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

// From the store: a column can bring a new field along while this is open.
const { data: internalFields } = storeToRefs(useInternalFieldStore());

const review = useInternalFieldReviewStore();

const checker = computed(
  () =>
    new TableTemplateReferenceChecker(
      event.form,
      internalFields.value ?? [],
      registrations,
    ),
);

const modifiedTemplates = ref<TableTemplate[]>(propTemplates());

// Deleting a field takes its columns out of the saved tables at once. The
// tables edited here have to follow, or saving them would bring those back.
watch(internalFields, (current, previous) => {
  if (!current || !previous) {
    return;
  }
  const ids = new Set(current.map(({ id }) => id));
  const deleted = new Set(
    previous.filter(({ id }) => !ids.has(id)).map(internalFieldPath),
  );
  if (deleted.size === 0) {
    return;
  }

  for (const template of modifiedTemplates.value) {
    const columns = template.columns.filter(({ field }) => !deleted.has(field));
    if (columns.length === template.columns.length) {
      continue;
    }
    template.columns = columns;
    if (!columns.some(({ name }) => name === template.sortBy)) {
      template.sortBy = null;
    }
  }
});

const showPlain = ref<boolean>(showPlainTemplate);

// Keyed by the raw template, so a lookup works for the list's own proxies.
const issueCounts = computed(
  () =>
    new Map(
      modifiedTemplates.value.map((template) => [
        toRaw(template),
        checker.value.check(template).length,
      ]),
    ),
);

// Follows the list as it is edited, before it is saved.
const uncovered = computed(() =>
  uncoveredQuestions(event.form, modifiedTemplates.value, locale.value),
);

// The label is the question's titles, its page's first.
const uncoveredGroups = computed(() => {
  const groups = new Map<
    string,
    { title: string; questions: { path: string; label: string }[] }
  >();
  for (const { path, label } of uncovered.value) {
    const [page = '', ...rest] = label.split(' > ');
    const title = rest.length > 0 ? page : '';
    const group = groups.get(title) ?? { title, questions: [] };
    group.questions.push({
      path,
      label: rest.length > 0 ? rest.join(' › ') : page,
    });
    groups.set(title, group);
  }

  return [...groups.values()];
});

function issueCount(template: TableTemplate): number {
  return issueCounts.value.get(toRaw(template)) ?? 0;
}

function propTemplates(): TableTemplate[] {
  // Filter generated templates as they cannot be edited and remove vue proxies
  const val = templates
    .filter((template) => template.generated !== true)
    .map(toRaw);

  return structuredClone(deepToRaw(val));
}

// Saves by itself, whatever becomes of the tables edited here.
function openInternalFields() {
  quasar.dialog({ component: InternalFieldsDialog, componentProps: { event } });
}

function addTemplate() {
  const template: TableTemplate = {
    id: 'filled-by-server',
    title: untranslated(t('default.title')),
    order: modifiedTemplates.value.length,
    indexed: true,
    actions: true,
    sortBy: 'first_name',
    filterStatus: ['ACCEPTED'],
    columns: [
      {
        label: {
          en: 'First Name',
          de: 'Vorname',
          fr: 'Prénom',
        },
        name: 'first_name',
        field: 'computedData.firstName',
        align: 'left',
        renderAs: 'name',
        sortable: true,
      },
      {
        label: {
          en: 'Last Name',
          de: 'Nachname',
          fr: 'Nom de famille',
        },
        name: 'last_name',
        field: 'computedData.lastName',
        align: 'left',
        renderAs: 'name',
        sortable: true,
      },
    ],
  };
  quasar
    .dialog({
      component: TableTemplateEditDialog,
      componentProps: {
        template,
        event,
        getChecker: () => checker.value,
      },
    })
    .onOk((payload) => {
      modifiedTemplates.value.push(payload);
    });
}

function editTemplate(template: TableTemplate) {
  quasar
    .dialog({
      component: TableTemplateEditDialog,
      componentProps: {
        template,
        event,
        getChecker: () => checker.value,
      },
      persistent: true,
    })
    .onOk((payload) => {
      const index = modifiedTemplates.value.indexOf(template);

      if (index < 0) {
        return;
      }

      modifiedTemplates.value[index] = payload;
    });
}

function onOKClick() {
  onDialogOK({
    templates: modifiedTemplates.value,
    showPlainTemplate: showPlain.value,
  } satisfies TableTemplateIndexResult);
}
</script>

<style scoped>
.uncovered {
  width: 340px;
  max-width: 90vw;
}

.uncovered-muted {
  color: var(--md3-on-surface-variant);
}

.uncovered-list {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
  color: var(--md3-on-surface);
}

.uncovered-list li + li {
  margin-top: 6px;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Edit Tables'

action:
  more: 'More'
  ok: 'Ok'
  cancel: 'Cancel'

issues: 'One reference is broken | {n} references are broken'

default:
  title: 'New template'

plain:
  label: 'Show all form answers'
  caption: 'A table with every answer as submitted, for the whole team'

uncovered:
  label: 'One question is in no table | {n} questions are in no table'
  caption: 'Their answers are only in each registration’s form data'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Tabellen bearbeiten'

action:
  more: 'Mehr'
  ok: 'Ok'
  cancel: 'Abbrechen'

issues: 'Ein Verweis ist fehlerhaft | {n} Verweise sind fehlerhaft'

default:
  title: 'Neue Vorlage'

plain:
  label: 'Alle Formularantworten anzeigen'
  caption: 'Eine Tabelle mit jeder Antwort so, wie sie abgeschickt wurde, für das ganze Team'

uncovered:
  label: 'Eine Frage ist in keiner Tabelle | {n} Fragen sind in keiner Tabelle'
  caption: 'Ihre Antworten stehen nur in den Formulardaten jeder Anmeldung'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Modifier les tableaux'

action:
  more: 'Plus'
  ok: 'Ok'
  cancel: 'Annuler'

issues: 'Une référence est invalide | {n} références sont invalides'

default:
  title: 'Nouveau modèle'

plain:
  label: 'Afficher toutes les réponses du formulaire'
  caption: "Un tableau avec chaque réponse telle qu'envoyée, pour toute l'équipe"

uncovered:
  label: 'Une question ne figure dans aucun tableau | {n} questions ne figurent dans aucun tableau'
  caption: 'Leurs réponses ne figurent que dans les données du formulaire de chaque inscription'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Edytuj tabele'

action:
  more: 'Więcej'
  ok: 'OK'
  cancel: 'Anuluj'

issues: 'Jedno odwołanie jest błędne | Błędne odwołania: {n}'

default:
  title: 'Nowy szablon'

plain:
  label: 'Pokaż wszystkie odpowiedzi z formularza'
  caption: 'Tabela z każdą odpowiedzią w przesłanej postaci, dla całego zespołu'

uncovered:
  label: 'Jedno pytanie nie występuje w żadnej tabeli | Pytania spoza tabel: {n}'
  caption: 'Ich odpowiedzi są tylko w danych formularza każdego zgłoszenia'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Upravit tabulky'

action:
  more: 'Více'
  ok: 'OK'
  cancel: 'Zrušit'

issues: 'Jeden odkaz je chybný | Chybné odkazy: {n}'

default:
  title: 'Nová šablona'

plain:
  label: 'Zobrazit všechny odpovědi z formuláře'
  caption: 'Tabulka se všemi odpověďmi tak, jak byly odeslány, pro celý tým'

uncovered:
  label: 'Jedna otázka není v žádné tabulce | Otázky mimo tabulky: {n}'
  caption: 'Jejich odpovědi jsou jen v údajích formuláře každé přihlášky'
</i18n>
