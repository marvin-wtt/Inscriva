<template>
  <page-state-handler
    :loading
    :error
    class="row justify-center q-pa-md"
  >
    <div class="col-12 col-md-8 col-lg-6 q-py-lg">
      <m-btn
        flat
        round
        icon="arrow_back"
        :aria-label="t('back')"
        class="q-mb-md"
        @click="goBack"
      />

      <h1 class="text-h4 q-mt-none q-mb-lg">
        {{ title }}
      </h1>

      <div
        v-if="versionCaption || pdfUrl"
        class="row items-center justify-between q-gutter-sm q-mb-lg"
      >
        <div class="text-body2 text-on-surface-variant">
          {{ versionCaption }}
        </div>
        <m-btn
          v-if="pdfUrl"
          :href="pdfUrl"
          :label="t('download')"
          icon="download"
          color="primary"
          outline
          rounded
          no-caps
          data-test="legal-download-pdf"
        />
      </div>

      <legal-placeholder v-if="html === null" />

      <!-- eslint-disable-next-line vue/no-v-html -- operator-authored content, not user input -->
      <div
        v-else
        class="legal-content"
        v-html="html"
      />
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import { useMeta } from 'quasar';
import { useRouter } from 'vue-router';
import { computed, ref, watch } from 'vue';
import type {
  LegalDocumentVersion,
  LegalDocumentType,
} from '@inscriva/common/entities';
import { createMarkdownConverter } from '@/utils/markdown';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import LegalPlaceholder from '@/components/legal/LegalPlaceholder.vue';
import { useLegalService } from '@/services/LegalService';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { useErrorExtractor } from '@/composables/errorText';

const props = defineProps<{
  type: LegalDocumentType;
  /** An earlier version's id; the current one when omitted. */
  versionId?: string | undefined;
}>();

const { t, locale } = useI18n();
const router = useRouter();
const { fetchCurrentDocuments, fetchDocumentVersion, getDocumentPdfUrl } =
  useLegalService();
const { to } = useObjectTranslation();
const { extractErrorText } = useErrorExtractor();

const loading = ref<boolean>(true);
const error = ref<string | null>(null);
const html = ref<string | null>(null);
const shown = ref<LegalDocumentVersion | null>(null);

const TITLES = {
  IMPRINT: 'imprint',
  PRIVACY_POLICY: 'privacyPolicy',
  TERMS_OF_SERVICE: 'terms',
  DATA_PROCESSING_AGREEMENT: 'dpa',
} as const;

const title = computed<string>(() => t(TITLES[props.type]));

// The imprint only matters as it stands, so it shows no version.
const versionCaption = computed<string | null>(() => {
  if (!shown.value || props.type === 'IMPRINT') {
    return null;
  }

  return t('version', {
    version: shown.value.version,
    date: new Date(shown.value.publishedAt).toLocaleDateString(locale.value, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }),
  });
});

const pdfUrl = computed<string | null>(() =>
  shown.value && html.value !== null
    ? getDocumentPdfUrl(props.type, shown.value.id, locale.value)
    : null,
);

async function fetchShown(type: LegalDocumentType) {
  if (props.versionId !== undefined) {
    return fetchDocumentVersion(type, props.versionId);
  }

  const current = await fetchCurrentDocuments();

  return current.find((version) => version.type === type) ?? null;
}

useMeta(() => {
  return {
    title: title.value,
    titleTemplate: (pageTitle) => `${pageTitle} | ${t('app_name')}`,
  };
});

watch(
  () => [props.type, props.versionId] as const,
  ([type]) => loadDocument(type),
  {
    immediate: true,
  },
);

async function loadDocument(type: LegalDocumentType) {
  loading.value = true;
  error.value = null;
  html.value = null;
  shown.value = null;

  try {
    // Operator-authored Markdown; markdown-it escapes raw HTML by default.
    shown.value = await fetchShown(type);
    const markdown = to(shown.value?.content);
    html.value = markdown ? createMarkdownConverter().render(markdown) : null;
  } catch (err) {
    error.value = extractErrorText(err);
  } finally {
    loading.value = false;
  }
}

function goBack() {
  if (window.history.length > 1) {
    router.back();
  } else {
    void router.push('/');
  }
}
</script>

<style lang="scss" scoped>
.legal-content {
  /* The document title above is the page's h1, so the editor's own top level
     (h2) has to read as a section heading under it — the browser's default
     scale sizes it as a title in its own right. An h1 from older content is
     sized the same, rather than as a second page title. */
  :deep(h1),
  :deep(h2),
  :deep(h3) {
    color: var(--md3-on-surface);
    font-weight: 500;
    line-height: 1.4;
  }

  :deep(h1),
  :deep(h2) {
    font-size: 1.5rem;
    margin: 2rem 0 0.5rem;
  }

  :deep(h3) {
    font-size: 1.25rem;
    margin: 1.5rem 0 0.5rem;
  }

  /* The first heading opens the document; the title already provides the gap. */
  :deep(h1:first-child),
  :deep(h2:first-child),
  :deep(h3:first-child) {
    margin-top: 0;
  }

  :deep(a) {
    color: var(--md3-primary);
  }
}
</style>

<i18n lang="yaml" locale="en">
imprint: 'Imprint'
privacyPolicy: 'Privacy Policy'
back: 'Back'
terms: 'Terms of Service'
dpa: 'Data Processing Agreement'
version: 'Version {version} of {date}'
download: 'Download PDF'
</i18n>

<i18n lang="yaml" locale="de">
imprint: 'Impressum'
privacyPolicy: 'Datenschutzerklärung'
back: 'Zurück'
terms: 'Nutzungsbedingungen'
dpa: 'Auftragsverarbeitungsvertrag'
version: 'Version {version} vom {date}'
download: 'PDF herunterladen'
</i18n>

<i18n lang="yaml" locale="fr">
imprint: 'Mentions légales'
privacyPolicy: 'Politique de confidentialité'
back: 'Retour'
terms: 'Conditions d’utilisation'
dpa: 'Accord de traitement des données'
version: 'Version {version} du {date}'
download: 'Télécharger le PDF'
</i18n>

<i18n lang="yaml" locale="pl">
imprint: 'Nota prawna'
privacyPolicy: 'Polityka prywatności'
back: 'Wstecz'
terms: 'Warunki korzystania'
dpa: 'Umowa powierzenia przetwarzania danych'
version: 'Wersja {version} z {date}'
download: 'Pobierz PDF'
</i18n>

<i18n lang="yaml" locale="cs">
imprint: 'Tiráž'
privacyPolicy: 'Zásady ochrany osobních údajů'
back: 'Zpět'
terms: 'Podmínky užívání'
dpa: 'Smlouva o zpracování osobních údajů'
version: 'Verze {version} ze dne {date}'
download: 'Stáhnout PDF'
</i18n>
