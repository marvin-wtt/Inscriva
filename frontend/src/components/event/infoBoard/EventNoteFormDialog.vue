<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="note ? t('title.edit') : t('title.create')"
      :width="600"
      @submit="onOKClick"
      @cancel="onDialogCancel"
      @submit.capture="saveTried = true"
    >
      <div class="note-form column no-wrap">
        <translated-input
          v-model="data.title"
          :label="t('field.title.label')"
          :locales
          :rules="[
            (val?: string) =>
              !saveTried ||
              !!val?.trim().length ||
              t('field.title.rule.required'),
            (val?: string) =>
              (val?.trim().length ?? 0) <= EVENT_NOTE_LIMITS.title ||
              t('field.title.rule.max', { max: n(EVENT_NOTE_LIMITS.title) }),
          ]"
          data-test="note-title"
          default-untranslated
          hide-bottom-space
          autofocus
          outlined
          rounded
        >
          <!-- The note's icon, chosen where it shows: before the title. -->
          <template #before>
            <q-btn
              :aria-label="t('field.icon.label')"
              class="icon-button"
              data-test="note-icon"
              round
              unelevated
            >
              <q-icon
                :name="data.icon"
                size="24px"
              />
              <q-icon
                name="edit"
                size="12px"
                class="icon-button__badge"
              />
              <q-tooltip :delay="400">{{ t('field.icon.label') }}</q-tooltip>
              <icon-picker-menu
                v-model="data.icon"
                :suggestions="NOTE_ICON_SUGGESTIONS"
              />
            </q-btn>
          </template>
        </translated-input>

        <translated-input
          v-model="data.body"
          :input="NotesInput"
          :label="t('field.body.label')"
          :locales
          :rules="[
            (val?: string | null) =>
              (val?.length ?? 0) <= EVENT_NOTE_LIMITS.body ||
              t('field.body.rule.max', { max: n(EVENT_NOTE_LIMITS.body) }),
          ]"
          data-test="note-body"
          default-untranslated
          hide-bottom-space
          outlined
          rounded
        >
          <template #prepend>
            <q-icon name="description" />
          </template>
        </translated-input>

        <div class="options row items-center no-wrap">
          <q-select
            v-if="groups.length > 1"
            v-model="data.group"
            :options="groupOptions"
            :aria-label="t('field.group.label')"
            class="col"
            data-test="note-group"
            emit-value
            map-options
            outlined
            rounded
            dense
          >
            <template #prepend>
              <country-icon
                v-if="data.group"
                :country="data.group"
                class="group-flag"
              />
              <q-icon
                v-else
                name="groups"
              />
            </template>
            <template #option="{ opt, itemProps }">
              <q-item v-bind="itemProps">
                <q-item-section avatar>
                  <country-icon
                    v-if="opt.value"
                    :country="opt.value"
                    class="group-flag"
                  />
                  <q-icon
                    v-else
                    name="groups"
                  />
                </q-item-section>
                <q-item-section>{{ opt.label }}</q-item-section>
              </q-item>
            </template>
          </q-select>
          <q-space v-else />

          <m-btn
            v-model="data.pinned"
            :label="t('field.pinned.label')"
            :icon="data.pinned ? 'push_pin' : 'o_push_pin'"
            data-test="note-pinned"
            secondary
            tonal
            no-caps
          >
            <q-tooltip :delay="400">{{ t('field.pinned.caption') }}</q-tooltip>
          </m-btn>
        </div>

        <div class="privacy-hint row no-wrap items-start">
          <q-icon
            name="health_and_safety"
            size="18px"
          />
          <span>{{ t('privacyHint') }}</span>
        </div>
      </div>

      <template #actions>
        <q-btn
          type="reset"
          outline
          rounded
          color="primary"
          :label="t('action.cancel')"
        />
        <q-btn
          type="submit"
          rounded
          color="primary"
          :label="note ? t('action.save') : t('action.create')"
          :loading="saving"
          data-test="note-submit"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { computed, reactive, ref } from 'vue';
import { type QSelectOption, useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import {
  EVENT_NOTE_LIMITS,
  type EventNote,
  type Translatable,
} from '@inscriva/common/entities';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import TranslatedInput from '@/components/common/inputs/TranslatedInput.vue';
import IconPickerMenu from '@/components/common/inputs/IconPickerMenu.vue';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import NotesInput from '@/components/common/notes/NotesInput.vue';
import { NOTE_ICON_SUGGESTIONS } from '@/components/event/infoBoard/noteIcons';
import { useEventNoteStore } from '@/stores/event-note-store';
import { countryName } from '@/utils/countries';

const { note, groups, locales } = defineProps<{
  /** The note to edit; a new one is created without. */
  note?: EventNote | undefined;
  groups: string[];
  locales: string[];
}>();

defineEmits([...useDialogPluginComponent.emits]);

type Text = Translatable | string | null | undefined;

const { t, n, locale } = useI18n();
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const noteStore = useEventNoteStore();

const data = reactive<{
  title: Text;
  body: Text;
  icon: string;
  group: string | null;
  pinned: boolean;
}>({
  title: note?.title,
  body: note?.body,
  icon: note?.icon ?? 'info',
  group: note?.group ?? null,
  pinned: note?.pinned ?? false,
});

const saving = ref<boolean>(false);

// A missing title is pointed out on saving, not when the field loses focus
// to the icon; from then on the error clears as soon as a title is typed.
const saveTried = ref<boolean>(false);

const groupOptions = computed<QSelectOption<string | null>[]>(() => [
  { label: t('field.group.all'), value: null },
  ...groups.map((group) => ({
    label: countryName(group, locale.value),
    value: group,
  })),
]);

// Texts left empty are dropped; no text at all is no content.
function cleaned(value: Text, trim: boolean): Translatable | null {
  if (!value) {
    return null;
  }
  const record = typeof value === 'string' ? { default: value } : value;
  const entries = Object.entries(record)
    .map(([key, text]) => [key, trim ? text.trim() : text] as const)
    .filter(([, text]) => text.trim() !== '');

  return entries.length > 0 ? Object.fromEntries(entries) : null;
}

// Closes only once saved, so a failed request keeps the input.
async function onOKClick() {
  const title = cleaned(data.title, true);
  if (saving.value || !title) {
    return;
  }

  saving.value = true;
  const payload = {
    title,
    body: cleaned(data.body, false),
    icon: data.icon,
    group: data.group,
    pinned: data.pinned,
  };
  try {
    if (note) {
      await noteStore.updateData(note.id, payload);
    } else {
      await noteStore.createData(payload);
    }
  } finally {
    saving.value = false;
  }

  onDialogOK();
}
</script>

<style scoped>
.icon-button {
  position: relative;
  width: 48px;
  height: 48px;
  color: var(--md3-on-primary-container);
  background: var(--md3-primary-container);
}

/* Says the icon can be changed. */
.icon-button__badge {
  position: absolute;
  right: -2px;
  bottom: -2px;
  padding: 3px;
  border-radius: 50%;
  color: var(--md3-on-secondary-container);
  background: var(--md3-secondary-container);
}

.options {
  gap: 8px;
}

.group-flag {
  width: 20px;
  border-radius: 2px;
}

.note-form {
  gap: 12px;
}

.privacy-hint {
  gap: 8px;
  color: var(--md3-on-surface-variant);
  font-size: 0.75rem;
  line-height: 1.4;
}
</style>

<i18n lang="yaml" locale="en">
title:
  create: 'Add to the info board'
  edit: 'Edit note'
field:
  title:
    label: 'Title'
    rule:
      required: 'Please enter a title'
      max: 'Use at most {max} characters'
  body:
    label: 'Content'
    rule:
      max: 'The content is too long: at most {max} characters'
  icon:
    label: 'Icon'
  group:
    label: 'Group'
    all: 'All groups'
  pinned:
    label: 'Pin'
    caption: 'Shown first and opened'
privacyHint: 'Leave health details about individual people out of the board: the health summary shows them from the registrations and removes them with the registration data.'
action:
  cancel: 'Cancel'
  create: 'Add'
  save: 'Save'
</i18n>

<i18n lang="yaml" locale="de">
title:
  create: 'Zur Infotafel hinzufügen'
  edit: 'Notiz bearbeiten'
field:
  title:
    label: 'Titel'
    rule:
      required: 'Bitte gib einen Titel ein'
      max: 'Höchstens {max} Zeichen'
  body:
    label: 'Inhalt'
    rule:
      max: 'Der Inhalt ist zu lang: höchstens {max} Zeichen'
  icon:
    label: 'Symbol'
  group:
    label: 'Gruppe'
    all: 'Alle Gruppen'
  pinned:
    label: 'Anheften'
    caption: 'Steht zuerst und ist aufgeklappt'
privacyHint: 'Gesundheitsangaben zu einzelnen Personen gehören nicht auf die Infotafel: Die Gesundheitsübersicht zeigt sie aus den Anmeldungen und löscht sie mit den Anmeldedaten.'
action:
  cancel: 'Abbrechen'
  create: 'Hinzufügen'
  save: 'Speichern'
</i18n>

<i18n lang="yaml" locale="fr">
title:
  create: "Ajouter au tableau d'infos"
  edit: 'Modifier la note'
field:
  title:
    label: 'Titre'
    rule:
      required: 'Saisis un titre'
      max: '{max} caractères au maximum'
  body:
    label: 'Contenu'
    rule:
      max: 'Le contenu est trop long : {max} caractères au maximum'
  icon:
    label: 'Icône'
  group:
    label: 'Groupe'
    all: 'Tous les groupes'
  pinned:
    label: 'Épingler'
    caption: 'Affichée en premier et ouverte'
privacyHint: "Ne mets pas d'informations de santé sur des personnes ici : le résumé santé les affiche depuis les inscriptions et les supprime avec les données d'inscription."
action:
  cancel: 'Annuler'
  create: 'Ajouter'
  save: 'Enregistrer'
</i18n>

<i18n lang="yaml" locale="pl">
title:
  create: 'Dodaj do tablicy informacyjnej'
  edit: 'Edytuj notatkę'
field:
  title:
    label: 'Tytuł'
    rule:
      required: 'Podaj tytuł'
      max: 'Maksymalnie {max} znaków'
  body:
    label: 'Treść'
    rule:
      max: 'Treść jest za długa: maksymalnie {max} znaków'
  icon:
    label: 'Ikona'
  group:
    label: 'Grupa'
    all: 'Wszystkie grupy'
  pinned:
    label: 'Przypnij'
    caption: 'Wyświetlana jako pierwsza i rozwinięta'
privacyHint: 'Nie umieszczaj tu informacji o zdrowiu poszczególnych osób: podsumowanie zdrowotne pokazuje je ze zgłoszeń i usuwa razem z danymi zgłoszeń.'
action:
  cancel: 'Anuluj'
  create: 'Dodaj'
  save: 'Zapisz'
</i18n>

<i18n lang="yaml" locale="cs">
title:
  create: 'Přidat na informační nástěnku'
  edit: 'Upravit poznámku'
field:
  title:
    label: 'Název'
    rule:
      required: 'Zadej název'
      max: 'Nejvýše {max} znaků'
  body:
    label: 'Obsah'
    rule:
      max: 'Obsah je příliš dlouhý: nejvýše {max} znaků'
  icon:
    label: 'Ikona'
  group:
    label: 'Skupina'
    all: 'Všechny skupiny'
  pinned:
    label: 'Připnout'
    caption: 'Zobrazí se první a rozbalená'
privacyHint: 'Zdravotní údaje o jednotlivých osobách sem nepatří: zdravotní přehled je zobrazuje z přihlášek a maže je spolu s daty přihlášek.'
action:
  cancel: 'Zrušit'
  create: 'Přidat'
  save: 'Uložit'
</i18n>
