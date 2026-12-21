<template>
  <page-state-handler
    :prevent-leave="anyModified"
    style="height: 1px"
  >
    <div class="absolute fit row no-wrap justify-center q-pa-md">
      <div class="column no-wrap col-sm-11 col-md-10 col-lg-9 col-12">
        <!-- Header -->
        <div class="q-mb-lg">
          <div class="text-h5 text-weight-medium">{{ t('title') }}</div>
          <div class="text-body2 text-grey-6 q-mt-xs">{{ t('subtitle') }}</div>
        </div>

        <!-- A tabbed document switcher (rather than stacking the editors)
             makes it obvious there is more than one legal document to edit. -->
        <div class="column no-wrap col legal-tabs">
          <q-tabs
            v-model="tab"
            align="left"
            no-caps
            active-color="primary"
            indicator-color="primary"
            class="q-mb-none text-on-surface-variant"
          >
            <q-tab
              v-for="document in DOCUMENTS"
              :key="document.type"
              :name="document.type"
              :icon="document.icon"
              :label="t(`${document.label}.title`)"
              :alert="modified[document.type] ? 'warning' : false"
              alert-icon="circle"
            />
          </q-tabs>
          <q-separator />

          <q-tab-panels
            v-model="tab"
            animated
            keep-alive
            class="col bg-transparent legal-panels"
          >
            <q-tab-panel
              v-for="document in DOCUMENTS"
              :key="document.type"
              :name="document.type"
              class="q-pa-none q-pt-lg"
              style="overflow-y: auto"
            >
              <legal-document-panel
                :ref="(el) => setPanel(document.type, el)"
                :type="document.type"
                class="full-height"
              />
            </q-tab-panel>
          </q-tab-panels>
        </div>
      </div>
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import { computed, reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import LegalDocumentPanel from '@/components/administration/legal/LegalDocumentPanel.vue';
import { useRouteTab } from '@/composables/routeTab';
import type { LegalDocumentType } from '@inscriva/common/entities';

const DOCUMENTS = [
  { type: 'IMPRINT', icon: 'badge', label: 'imprint' },
  { type: 'PRIVACY_POLICY', icon: 'shield', label: 'privacyPolicy' },
  { type: 'TERMS_OF_SERVICE', icon: 'gavel', label: 'terms' },
  { type: 'DATA_PROCESSING_AGREEMENT', icon: 'handshake', label: 'dpa' },
] as const satisfies readonly {
  type: LegalDocumentType;
  icon: string;
  label: string;
}[];

const TABS = DOCUMENTS.map(({ type }) => type);

const { t } = useI18n();
const tab = useRouteTab(TABS);

type Panel = InstanceType<typeof LegalDocumentPanel>;
const panels = reactive<Partial<Record<LegalDocumentType, Panel>>>({});

function setPanel(type: LegalDocumentType, el: unknown) {
  if (el) {
    panels[type] = el as Panel;
  } else {
    delete panels[type];
  }
}

// Flags unsaved edits on the tab, so switching never silently drops them.
const modified = computed(() =>
  Object.fromEntries(
    DOCUMENTS.map(({ type }) => [type, panels[type]?.isModified ?? false]),
  ),
);
const anyModified = computed(() => Object.values(modified.value).some(Boolean));
</script>

<style scoped>
.legal-tabs {
  min-height: 0;
}

.legal-panels {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-height: 0;
}

/* Quasar wraps each q-tab-panel in its own internal .q-panel div (the
   transition/swipe container) — that's the actual flex child of
   .legal-panels, not .q-tab-panel itself. Without pinning its min-height,
   it falls back to its content's intrinsic height (since Quasar leaves its
   overflow as the visible default) and refuses to shrink, so the panel
   pushes past the viewport instead of scrolling internally. */
.legal-panels :deep(.q-panel) {
  flex: 1;
  min-height: 0;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Legal Content'
subtitle: 'Manage the Imprint and Privacy Policy shown to visitors.'
imprint:
  title: 'Imprint'
privacyPolicy:
  title: 'Privacy Policy'
terms:
  title: 'Terms of Service'
dpa:
  title: 'Data Processing Agreement'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Rechtliche Inhalte'
subtitle: 'Verwalte Impressum und Datenschutzerklärung für Besucher.'
imprint:
  title: 'Impressum'
privacyPolicy:
  title: 'Datenschutzerklärung'
terms:
  title: 'Nutzungsbedingungen'
dpa:
  title: 'Auftragsverarbeitungsvertrag'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Contenu légal'
subtitle: 'Gérer les mentions légales et la politique de confidentialité affichées aux visiteurs.'
imprint:
  title: 'Mentions légales'
privacyPolicy:
  title: 'Politique de confidentialité'
terms:
  title: 'Conditions d’utilisation'
dpa:
  title: 'Accord de traitement des données'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Treści prawne'
subtitle: 'Zarządzaj notą prawną i polityką prywatności widoczną dla odwiedzających.'
imprint:
  title: 'Nota prawna'
privacyPolicy:
  title: 'Polityka prywatności'
terms:
  title: 'Warunki korzystania'
dpa:
  title: 'Umowa powierzenia'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Právní obsah'
subtitle: 'Spravujte tiráž a zásady ochrany osobních údajů zobrazované návštěvníkům.'
imprint:
  title: 'Tiráž'
privacyPolicy:
  title: 'Zásady ochrany osobních údajů'
terms:
  title: 'Podmínky užívání'
dpa:
  title: 'Smlouva o zpracování'
</i18n>
