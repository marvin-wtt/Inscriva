<template>
  <q-dialog
    ref="dialogRef"
    persistent
    @hide="onDialogHide"
  >
    <q-card class="q-dialog-plugin q-pb-none">
      <q-card-section class="row items-center no-wrap q-pr-sm">
        <div class="text-h6 col">{{ t('title') }}</div>
        <!-- Rarely changed, so out of the way: the generated table of every
             answer, which isn't a template of its own. -->
        <q-btn
          icon="more_vert"
          flat
          round
          dense
          data-test="table-templates-menu"
        >
          <q-tooltip>{{ t('action.more') }}</q-tooltip>
          <q-menu>
            <q-list style="max-width: 320px">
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
import SortableList from '@/components/common/SortableList.vue';
import { computed, ref, toRaw } from 'vue';
import { TableTemplateReferenceChecker } from '@inscriva/common/form';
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
const { t } = useI18n();
const { to } = useObjectTranslation();
const { can } = usePermissions();

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

const checker = computed(
  () => new TableTemplateReferenceChecker(event.form, registrations),
);

const modifiedTemplates = ref<TableTemplate[]>(propTemplates());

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
        checker: checker.value,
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
        checker: checker.value,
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

<style scoped></style>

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
</i18n>
