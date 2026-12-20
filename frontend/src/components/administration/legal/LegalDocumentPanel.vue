<template>
  <!-- Every save adds a version. The history sits beside the editor from md
       up and below it on phones. -->
  <div class="row q-col-gutter-lg">
    <div class="col-12 col-md-8 column no-wrap document-panel">
      <legal-document-editor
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
        v-if="versions.length > 0"
        bordered
        separator
        class="rounded-md"
      >
        <q-item
          v-for="version in versions"
          :key="version.id"
          :href="versionHref(version.version)"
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
        </q-item>
      </q-list>
      <div
        v-else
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
const { fetchDocumentVersions, publishDocument } = useLegalService();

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

function versionHref(version: number) {
  return route
    ? router.resolve({ name: route, params: { version: version.toString() } })
        .href
    : undefined;
}

const versions = ref<LegalDocumentVersion[]>([]);
const current = computed(() => versions.value[0]);
const editorRef = ref<InstanceType<typeof LegalDocumentEditor> | null>(null);
const isModified = computed(() => editorRef.value?.isModified ?? false);

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(locale.value, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

async function load() {
  versions.value = await fetchDocumentVersions(type);
}

// An emptied imprint or policy is published as an empty version; `required`
// keeps an agreement from getting here empty.
async function onPublish(content: Translatable | null) {
  const version = await publishDocument(type, content ?? {});
  await load();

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
action:
  publish: 'Publish new version'
</i18n>

<i18n lang="yaml" locale="de">
history: 'Veröffentlichte Versionen'
version: 'Version {version}'
current: 'Gültig'
none: 'Noch nichts veröffentlicht.'
publishHint: 'Veröffentlichen erstellt eine neue Version. Organisationen werden gebeten, sie zu akzeptieren.'
saveHint: 'Beim Speichern bleibt der vorherige Text im Verlauf erhalten.'
action:
  publish: 'Neue Version veröffentlichen'
</i18n>

<i18n lang="yaml" locale="fr">
history: 'Versions publiées'
version: 'Version {version}'
current: 'En vigueur'
none: 'Rien n’est encore publié.'
publishHint: 'Publier crée une nouvelle version. Les organisations sont invitées à l’accepter.'
saveHint: 'L’enregistrement conserve le texte précédent dans l’historique.'
action:
  publish: 'Publier une nouvelle version'
</i18n>

<i18n lang="yaml" locale="pl">
history: 'Opublikowane wersje'
version: 'Wersja {version}'
current: 'Obowiązująca'
none: 'Nic jeszcze nie opublikowano.'
publishHint: 'Publikacja tworzy nową wersję. Organizacje zostaną poproszone o jej akceptację.'
saveHint: 'Zapisanie zachowuje poprzedni tekst w historii.'
action:
  publish: 'Opublikuj nową wersję'
</i18n>

<i18n lang="yaml" locale="cs">
history: 'Zveřejněné verze'
version: 'Verze {version}'
current: 'Platná'
none: 'Zatím nic nezveřejněno.'
publishHint: 'Zveřejnění vytvoří novou verzi. Organizace budou požádány o její přijetí.'
saveHint: 'Uložením zůstane předchozí text v historii.'
action:
  publish: 'Zveřejnit novou verzi'
</i18n>
