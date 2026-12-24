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
        :label="t('action.download')"
        icon="download"
        color="primary"
        data-test="recovery-codes-download"
        tonal
        @click="onDownload"
      />
      <m-btn
        :label="t('action.copy')"
        icon="content_copy"
        color="primary"
        flat
        @click="onCopy"
      />
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import { copyToClipboard, exportFile, useQuasar } from 'quasar';
import { appName } from '@/utils/appName';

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

// Found again years later, the file has to explain itself
function onDownload() {
  const app = appName();
  const slug = app.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');
  const content = [
    t('file.title', { app }),
    window.location.origin,
    '',
    t('file.usage'),
    '',
    codesAsText(),
    '',
  ].join('\n');

  exportFile(`${slug}-recovery-codes.txt`, content, 'text/plain');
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
warning: 'These codes are shown only once. Download or print them now.'
file:
  title: 'Recovery codes for {app}'
  usage: 'If you can’t use your passkey or your phone: sign in with your email address and password, choose “Use a recovery code instead” and enter one of these codes. Each code works once.'
action:
  copy: 'Copy'
  download: 'Download'
notify:
  copied: 'Recovery codes copied to clipboard'
</i18n>

<i18n lang="yaml" locale="de">
warning: 'Diese Codes werden nur einmal angezeigt. Lade sie jetzt herunter oder drucke sie aus.'
file:
  title: 'Wiederherstellungscodes für {app}'
  usage: 'Falls du deinen Passkey oder dein Handy nicht verwenden kannst: Melde dich mit E-Mail-Adresse und Passwort an, wähle „Stattdessen einen Wiederherstellungscode verwenden“ und gib einen dieser Codes ein. Jeder Code funktioniert einmal.'
action:
  copy: 'Kopieren'
  download: 'Herunterladen'
notify:
  copied: 'Wiederherstellungscodes in die Zwischenablage kopiert'
</i18n>

<i18n lang="yaml" locale="fr">
warning: 'Ces codes ne sont affichés qu’une seule fois. Téléchargez-les ou imprimez-les maintenant.'
file:
  title: 'Codes de récupération pour {app}'
  usage: 'Si vous ne pouvez pas utiliser votre clé d’accès ou votre téléphone : connectez-vous avec votre adresse e-mail et votre mot de passe, choisissez « Utiliser plutôt un code de récupération » et saisissez l’un de ces codes. Chaque code fonctionne une seule fois.'
action:
  copy: 'Copier'
  download: 'Télécharger'
notify:
  copied: 'Codes de récupération copiés dans le presse-papiers'
</i18n>

<i18n lang="yaml" locale="pl">
warning: 'Te kody są wyświetlane tylko raz. Pobierz je lub wydrukuj teraz.'
file:
  title: 'Kody odzyskiwania do {app}'
  usage: 'Jeśli nie możesz użyć klucza dostępu ani telefonu: zaloguj się adresem e-mail i hasłem, wybierz „Użyj zamiast tego kodu odzyskiwania” i wpisz jeden z tych kodów. Każdy kod działa jeden raz.'
action:
  copy: 'Kopiuj'
  download: 'Pobierz'
notify:
  copied: 'Kody odzyskiwania skopiowane do schowka'
</i18n>

<i18n lang="yaml" locale="cs">
warning: 'Tyto kódy se zobrazí pouze jednou. Stáhněte si je nebo vytiskněte nyní.'
file:
  title: 'Kódy pro obnovení pro {app}'
  usage: 'Pokud nemůžete použít přístupový klíč ani telefon: přihlaste se e-mailovou adresou a heslem, zvolte „Použít místo toho kód pro obnovení“ a zadejte jeden z těchto kódů. Každý kód funguje jednou.'
action:
  copy: 'Kopírovat'
  download: 'Stáhnout'
notify:
  copied: 'Kódy pro obnovení zkopírovány do schránky'
</i18n>
