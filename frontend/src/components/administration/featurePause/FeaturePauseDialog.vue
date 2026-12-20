<template>
  <q-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <q-card class="feature-pause-dialog">
      <q-form @submit="onSubmit">
        <q-card-section class="q-pb-none">
          <div class="text-h6">
            {{
              editing
                ? t('title.edit', { feature: label })
                : t('title.pause', { feature: label })
            }}
          </div>
        </q-card-section>

        <q-card-section class="q-gutter-y-md">
          <!-- What it does, in the warning color: pausing turns people away. -->
          <div
            v-if="!editing"
            class="row no-wrap items-start rounded-md q-pa-sm bg-warning-container text-on-warning-container"
          >
            <q-icon
              name="warning"
              size="20px"
              class="q-mr-sm"
            />
            <span class="text-body2">{{ description }}</span>
          </div>

          <translated-input
            v-model="note"
            :label="t('note.label')"
            :hint="t('note.hint')"
            :locales="APP_LOCALES"
            add-languages
            default-untranslated
            type="textarea"
            autogrow
            maxlength="500"
            outlined
            rounded
            data-test="feature-pause-note"
          />
        </q-card-section>

        <q-card-actions align="right">
          <q-btn
            :label="t('action.cancel')"
            flat
            rounded
            no-caps
            color="primary"
            @click="onDialogCancel"
          />
          <q-btn
            :label="editing ? t('action.save') : t('action.pause')"
            type="submit"
            :color="editing ? 'primary' : 'warning'"
            :text-color="editing ? undefined : 'on-warning'"
            :icon="editing ? undefined : 'pause'"
            unelevated
            rounded
            no-caps
            data-test="feature-pause-confirm"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import type { Translatable } from '@inscriva/common/entities';
import TranslatedInput from '@/components/common/inputs/TranslatedInput.vue';
import { APP_LOCALES } from '@/i18n/locales';

const {
  label,
  description,
  initialNote = null,
  editing = false,
} = defineProps<{
  /** The feature's name, as the admin page shows it. */
  label: string;
  /** What pausing it stops. */
  description: string;
  initialNote?: Translatable | null;
  /** Editing the note of a pause already in place. */
  editing?: boolean;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent<Translatable | null>();
const { t } = useI18n();

const note = ref<Translatable | undefined>(
  initialNote ? { ...initialNote } : undefined,
);

// Trimmed, with empty translations dropped; nothing left means no note.
function clean(value: Translatable | undefined): Translatable | null {
  const entries = Object.entries(value ?? {})
    .map(([locale, text]) => [locale, text.trim()] as const)
    .filter(([, text]) => text);

  return entries.length > 0 ? Object.fromEntries(entries) : null;
}

function onSubmit() {
  onDialogOK(clean(note.value));
}
</script>

<style scoped lang="scss">
.feature-pause-dialog {
  width: 520px;
  max-width: 90vw;
}
</style>

<i18n lang="yaml" locale="en">
title:
  pause: 'Pause {feature}?'
  edit: 'Note for {feature}'
note:
  label: 'Note (optional)'
  hint: 'Shown to visitors below the paused notice, e.g. when it comes back.'
action:
  cancel: 'Cancel'
  pause: 'Pause'
  save: 'Save'
</i18n>

<i18n lang="yaml" locale="de">
title:
  pause: '{feature} pausieren?'
  edit: 'Hinweis zu {feature}'
note:
  label: 'Hinweis (optional)'
  hint: 'Wird Besuchern unter dem Pausenhinweis angezeigt, z. B. wann es weitergeht.'
action:
  cancel: 'Abbrechen'
  pause: 'Pausieren'
  save: 'Speichern'
</i18n>

<i18n lang="yaml" locale="fr">
title:
  pause: 'Suspendre {feature} ?'
  edit: 'Note pour {feature}'
note:
  label: 'Note (facultative)'
  hint: 'Affichée aux visiteurs sous l’avis de suspension, par exemple pour dire quand cela reprend.'
action:
  cancel: 'Annuler'
  pause: 'Suspendre'
  save: 'Enregistrer'
</i18n>

<i18n lang="yaml" locale="pl">
title:
  pause: 'Wstrzymać: {feature}?'
  edit: 'Notatka: {feature}'
note:
  label: 'Notatka (opcjonalnie)'
  hint: 'Wyświetlana odwiedzającym pod informacją o wstrzymaniu, np. kiedy funkcja wróci.'
action:
  cancel: 'Anuluj'
  pause: 'Wstrzymaj'
  save: 'Zapisz'
</i18n>

<i18n lang="yaml" locale="cs">
title:
  pause: 'Pozastavit: {feature}?'
  edit: 'Poznámka: {feature}'
note:
  label: 'Poznámka (nepovinná)'
  hint: 'Zobrazí se návštěvníkům pod upozorněním na pozastavení, např. kdy funkce znovu poběží.'
action:
  cancel: 'Zrušit'
  pause: 'Pozastavit'
  save: 'Uložit'
</i18n>
