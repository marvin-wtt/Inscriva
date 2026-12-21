<template>
  <!-- Every save adds a version. The history sits beside the editor from md
       up and below it on phones. -->
  <div class="row q-col-gutter-lg">
    <div class="col-12 col-md-8 column no-wrap document-panel">
      <q-skeleton
        v-if="isLoading"
        type="rect"
        class="col rounded-md"
      />
      <div
        v-else-if="error || !versions"
        class="col column items-center justify-center q-gutter-y-sm text-center"
        data-test="legal-document-error"
      >
        <q-icon
          name="error_outline"
          size="48px"
          color="error"
        />
        <div class="text-body1">{{ t('error.title') }}</div>
        <div
          v-if="error"
          class="text-body2 text-on-surface-variant"
        >
          {{ error }}
        </div>
        <m-btn
          :label="t('error.retry')"
          icon="refresh"
          color="primary"
          rounded
          unelevated
          no-caps
          @click="load()"
        />
      </div>
      <!-- Mounted only once the versions are in: it takes its text at setup. -->
      <legal-document-editor
        v-else
        class="col"
        ref="editorRef"
        :content="current?.content ?? null"
        :save="onPublish"
        :save-label="agreement ? t('action.publish') : undefined"
        :required="agreement"
      />
      <div class="text-caption text-on-surface-variant q-mt-sm">
        {{ agreement ? t('publishHint') : t('saveHint') }}
      </div>
    </div>

    <div class="col-12 col-md-4">
      <div class="text-subtitle2 q-mb-sm">{{ t('history') }}</div>
      <q-list
        v-if="isLoading"
        bordered
        separator
        class="rounded-md"
      >
        <q-item
          v-for="n in 3"
          :key="n"
        >
          <q-item-section>
            <q-skeleton
              type="text"
              width="40%"
            />
            <q-skeleton
              type="text"
              width="25%"
            />
          </q-item-section>
        </q-item>
      </q-list>
      <q-list
        v-else-if="versions && versions.length > 0"
        bordered
        separator
        class="rounded-md"
      >
        <q-item
          v-for="version in versions"
          :key="version.id"
          :href="versionHref(version.id)"
          :clickable="!!route"
          target="_blank"
        >
          <q-item-section>
            <q-item-label>
              {{ t('version', { version: version.version }) }}
            </q-item-label>
            <q-item-label caption>
              {{ formatDate(version.publishedAt) }}
            </q-item-label>
          </q-item-section>
          <q-item-section
            v-if="version.id === current?.id"
            side
          >
            <q-badge
              :label="t('current')"
              color="primary"
              rounded
            />
          </q-item-section>
          <q-item-section
            v-if="hasContent(version)"
            side
          >
            <!-- A button, not a link: the item itself is already a link. -->
            <m-btn
              :aria-label="t('download')"
              icon="download"
              color="on-surface-variant"
              flat
              round
              dense
              @click.stop.prevent="download(version)"
            >
              <q-tooltip :delay="300">{{ t('download') }}</q-tooltip>
            </m-btn>
          </q-item-section>
        </q-item>
      </q-list>
      <div
        v-else-if="versions"
        class="text-body2 text-on-surface-variant"
      >
        {{ t('none') }}
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import LegalDocumentEditor from '@/components/administration/legal/LegalDocumentEditor.vue';
import { useLegalService } from '@/services/LegalService';
import { useResource } from '@/composables/resource';
import {
  LEGAL_AGREEMENT_TYPES,
  type LegalDocumentType,
  type LegalDocumentVersion,
  type Translatable,
} from '@inscriva/common/entities';

const { type } = defineProps<{
  type: LegalDocumentType;
}>();

const { t, locale } = useI18n();
const router = useRouter();
const { fetchDocumentVersions, getDocumentPdfUrl, publishDocument } =
  useLegalService();

const agreement = (
  LEGAL_AGREEMENT_TYPES as readonly LegalDocumentType[]
).includes(type);
// The imprint only matters as it stands, so its old versions have no page.
const ROUTES: Record<LegalDocumentType, string | null> = {
  IMPRINT: null,
  PRIVACY_POLICY: 'privacy-policy',
  TERMS_OF_SERVICE: 'terms',
  DATA_PROCESSING_AGREEMENT: 'data-processing-agreement',
};
const route = ROUTES[type];

function versionHref(id: string) {
  return route
    ? router.resolve({ name: route, params: { versionId: id } }).href
    : undefined;
}

// An emptied imprint or policy has nothing to download.
function hasContent(version: LegalDocumentVersion) {
  return Object.keys(version.content).length > 0;
}

function download(version: LegalDocumentVersion) {
  window.location.assign(getDocumentPdfUrl(type, version.id, locale.value));
}

const {
  data: versions,
  isLoading,
  error,
  load,
  reload,
} = useResource<LegalDocumentVersion[]>({
  fetch: () => fetchDocumentVersions(type),
});
const current = computed(() => versions.value?.[0]);
const editorRef = ref<InstanceType<typeof LegalDocumentEditor> | null>(null);
const isModified = computed(() => editorRef.value?.isModified ?? false);

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(locale.value, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

// An emptied imprint or policy is published as an empty version; `required`
// keeps an agreement from getting here empty. The reload runs in the
// background, so the editor stays mounted.
async function onPublish(content: Translatable | null) {
  const version = await publishDocument(type, content);
  await reload();

  return version.content;
}

void load();

defineExpose({ isModified });
</script>

<style scoped>
/* A full-height panel on wide screens; on phones the history follows below. */
@media (min-width: 1024px) {
  .document-panel {
    height: 100%;
  }
}

.document-panel {
  min-height: 480px;
}
</style>

<i18n lang="yaml" locale="en">
history: 'Published versions'
version: 'Version {version}'
current: 'In force'
none: 'Nothing published yet.'
publishHint: 'Publishing creates a new version. Organizations are asked to accept it.'
saveHint: 'Saving keeps the previous text in the history.'
download: 'Download PDF'
action:
  publish: 'Publish new version'
error:
  title: 'This document could not be loaded'
  retry: 'Try again'
</i18n>

<i18n lang="yaml" locale="de">
history: 'Veröffentlichte Versionen'
version: 'Version {version}'
current: 'Gültig'
none: 'Noch nichts veröffentlicht.'
publishHint: 'Veröffentlichen erstellt eine neue Version. Organisationen werden gebeten, sie zu akzeptieren.'
saveHint: 'Beim Speichern bleibt der vorherige Text im Verlauf erhalten.'
download: 'PDF herunterladen'
action:
  publish: 'Neue Version veröffentlichen'
error:
  title: 'Das Dokument konnte nicht geladen werden'
  retry: 'Erneut versuchen'
</i18n>

<i18n lang="yaml" locale="fr">
history: 'Versions publiées'
version: 'Version {version}'
current: 'En vigueur'
none: 'Rien n’est encore publié.'
publishHint: 'Publier crée une nouvelle version. Les organisations sont invitées à l’accepter.'
saveHint: 'L’enregistrement conserve le texte précédent dans l’historique.'
download: 'Télécharger le PDF'
action:
  publish: 'Publier une nouvelle version'
error:
  title: 'Impossible de charger ce document'
  retry: 'Réessayer'
</i18n>

<i18n lang="yaml" locale="pl">
history: 'Opublikowane wersje'
version: 'Wersja {version}'
current: 'Obowiązująca'
none: 'Nic jeszcze nie opublikowano.'
publishHint: 'Publikacja tworzy nową wersję. Organizacje zostaną poproszone o jej akceptację.'
saveHint: 'Zapisanie zachowuje poprzedni tekst w historii.'
download: 'Pobierz PDF'
action:
  publish: 'Opublikuj nową wersję'
error:
  title: 'Nie udało się wczytać tego dokumentu'
  retry: 'Spróbuj ponownie'
</i18n>

<i18n lang="yaml" locale="cs">
history: 'Zveřejněné verze'
version: 'Verze {version}'
current: 'Platná'
none: 'Zatím nic nezveřejněno.'
publishHint: 'Zveřejnění vytvoří novou verzi. Organizace budou požádány o její přijetí.'
saveHint: 'Uložením zůstane předchozí text v historii.'
download: 'Stáhnout PDF'
action:
  publish: 'Zveřejnit novou verzi'
error:
  title: 'Dokument se nepodařilo načíst'
  retry: 'Zkusit znovu'
</i18n>
