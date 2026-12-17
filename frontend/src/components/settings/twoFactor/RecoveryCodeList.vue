<template>
  <div class="column q-gutter-y-md">
    <q-banner
      dense
      class="recovery-banner rounded-md"
    >
      <template #avatar>
        <q-icon name="warning" />
      </template>
      {{ t('warning') }}
    </q-banner>

    <div
      class="recovery-grid"
      data-test="recovery-codes"
    >
      <code
        v-for="code in codes"
        :key="code"
        class="recovery-code"
      >
        {{ code }}
      </code>
    </div>

    <div class="row items-center q-gutter-x-sm">
      <m-btn
        :label="t('action.copy')"
        icon="content_copy"
        color="primary"
        flat
        @click="onCopy"
      />
      <m-btn
        :label="t('action.download')"
        icon="download"
        color="primary"
        flat
        @click="onDownload"
      />
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import { copyToClipboard, exportFile, useQuasar } from 'quasar';

const { codes } = defineProps<{
  codes: string[];
}>();

const { t } = useI18n();
const quasar = useQuasar();

function codesAsText(): string {
  return codes.join('\n');
}

function onCopy() {
  void copyToClipboard(codesAsText()).then(() => {
    quasar.notify({
      message: t('notify.copied'),
      color: 'positive',
      icon: 'check',
    });
  });
}

function onDownload() {
  exportFile('recovery-codes.txt', codesAsText(), 'text/plain');
}
</script>

<style scoped lang="scss">
.recovery-banner {
  background: var(--md3-warning-container);
  color: var(--md3-on-warning-container);
}

.recovery-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.recovery-code {
  font-family: monospace;
  font-size: 1rem;
  letter-spacing: 1px;
  padding: 8px 12px;
  border-radius: 8px;
  text-align: center;
  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface);
}
</style>

<i18n lang="yaml" locale="en">
warning: "These codes are shown only once. Save them now — you won't be able to
  see them again. Any previously generated codes are no longer valid."
action:
  copy: 'Copy'
  download: 'Download'
notify:
  copied: 'Recovery codes copied to clipboard'
</i18n>

<i18n lang="yaml" locale="de">
warning: 'Diese Codes werden nur einmal angezeigt. Speichere sie jetzt – du
  kannst sie später nicht mehr einsehen. Zuvor generierte Codes sind nicht mehr
  gültig.'
action:
  copy: 'Kopieren'
  download: 'Herunterladen'
notify:
  copied: 'Wiederherstellungscodes in die Zwischenablage kopiert'
</i18n>

<i18n lang="yaml" locale="fr">
warning: "Ces codes ne sont affichés qu'une seule fois. Enregistrez-les
  maintenant : vous ne pourrez plus les voir. Les codes générés précédemment ne
  sont plus valides."
action:
  copy: 'Copier'
  download: 'Télécharger'
notify:
  copied: 'Codes de récupération copiés dans le presse-papiers'
</i18n>

<i18n lang="yaml" locale="pl">
warning: 'Te kody są wyświetlane tylko raz. Zapisz je teraz — nie będziesz mógł
  ich ponownie zobaczyć. Wcześniej wygenerowane kody nie są już ważne.'
action:
  copy: 'Kopiuj'
  download: 'Pobierz'
notify:
  copied: 'Kody odzyskiwania skopiowane do schowka'
</i18n>

<i18n lang="yaml" locale="cs">
warning: 'Tyto kódy se zobrazí pouze jednou. Uložte si je nyní — později je již
  neuvidíte. Dříve vygenerované kódy již nejsou platné.'
action:
  copy: 'Kopírovat'
  download: 'Stáhnout'
notify:
  copied: 'Kódy pro obnovení zkopírovány do schránky'
</i18n>
