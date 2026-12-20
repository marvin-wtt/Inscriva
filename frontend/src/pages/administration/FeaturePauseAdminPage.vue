<template>
  <page-state-handler
    :error
    padding
  >
    <div class="feature-pause-page column no-wrap q-gutter-y-lg">
      <div>
        <div class="text-h5 text-weight-medium">{{ t('title') }}</div>
        <div class="text-body2 text-on-surface-variant q-mt-xs">
          {{ t('subtitle') }}
        </div>
      </div>

      <q-list
        bordered
        separator
        class="feature-pause-page__list rounded-xl"
      >
        <!-- A paused row keeps the list's surface and is marked in the warning
             color (a deliberate state that turns people away, not an error):
             the icon, the badge and who paused it. -->
        <q-item
          v-for="feature in PAUSABLE_FEATURES"
          :key="feature"
          :data-test="`feature-pause-${feature}`"
          class="q-py-md"
        >
          <q-item-section avatar>
            <q-avatar
              v-if="pauseOf(feature)"
              icon="pause"
              size="40px"
              font-size="22px"
              class="bg-warning-container text-on-warning-container"
            />
            <q-avatar
              v-else
              :icon="ICONS[feature]"
              size="40px"
              font-size="22px"
              class="text-on-surface-variant"
            />
          </q-item-section>

          <q-item-section>
            <q-item-label class="row items-center q-gutter-x-sm">
              <span class="text-weight-medium">
                {{ t(`feature.${feature}.label`) }}
              </span>
              <q-badge
                v-if="pauseOf(feature)"
                rounded
                class="bg-warning-container text-on-warning-container"
                :label="t('paused')"
              />
            </q-item-label>
            <q-item-label caption>
              {{ t(`feature.${feature}.description`) }}
            </q-item-label>
            <template v-if="pauseOf(feature)">
              <q-item-label
                caption
                class="text-warning text-weight-medium"
              >
                {{ pausedCaption(pauseOf(feature)!) }}
              </q-item-label>
              <q-item-label
                v-if="pauseOf(feature)!.note"
                caption
                :data-test="`feature-pause-note-${feature}`"
              >
                {{ t('note', { note: to(pauseOf(feature)!.note) }) }}
              </q-item-label>
            </template>
          </q-item-section>

          <q-item-section side>
            <q-skeleton
              v-if="loading"
              type="QBtn"
            />
            <div
              v-else-if="pauseOf(feature)"
              class="row no-wrap items-center q-gutter-x-sm"
            >
              <q-btn
                icon="edit_note"
                round
                flat
                class="text-on-surface-variant"
                :disable="pending"
                :data-test="`feature-edit-note-${feature}`"
                @click="openDialog(feature, pauseOf(feature))"
              >
                <q-tooltip>{{ t('action.editNote') }}</q-tooltip>
              </q-btn>
              <m-btn
                :label="t('action.resume')"
                icon="play_arrow"
                color="primary"
                :loading="pending"
                rounded
                unelevated
                no-caps
                :data-test="`feature-resume-${feature}`"
                @click="resume(feature)"
              />
            </div>
            <m-btn
              v-else
              :label="t('action.pause')"
              icon="pause"
              tonal
              color="primary"
              :loading="pending"
              rounded
              no-caps
              :data-test="`feature-pause-action-${feature}`"
              @click="openDialog(feature)"
            />
          </q-item-section>
        </q-item>
      </q-list>
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import type {
  FeaturePauseDetails,
  Translatable,
} from '@inscriva/common/entities';
import {
  PAUSABLE_FEATURES,
  type PausableFeature,
} from '@inscriva/common/feature-pause';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import { useAPIService } from '@/services/APIService';
import { useResource } from '@/composables/resource';
import { useFeaturePauseStore } from '@/stores/feature-pause-store';
import { useObjectTranslation } from '@/composables/objectTranslation';
import FeaturePauseDialog from '@/components/administration/featurePause/FeaturePauseDialog.vue';

const ICONS: Record<PausableFeature, string> = {
  signup: 'person_add',
  registrations: 'how_to_reg',
  organizations: 'apartment',
  newsletterSignups: 'mark_email_read',
};

const { t, d } = useI18n();
const { to } = useObjectTranslation();
const quasar = useQuasar();
const api = useAPIService();
const featurePauseStore = useFeaturePauseStore();

const {
  data: pauses,
  error,
  isLoading: loading,
  load,
  pending,
  mutate,
} = useResource<FeaturePauseDetails[]>({
  name: 'featurePause',
  fetch: () => api.fetchFeaturePauseDetails(),
});

void load();

function pauseOf(feature: PausableFeature): FeaturePauseDetails | undefined {
  return pauses.value?.find((pause) => pause.feature === feature);
}

function pausedCaption(pause: FeaturePauseDetails): string {
  const date = d(pause.pausedAt, 'dateTime');

  return pause.pausedBy
    ? t('pausedBy', { name: pause.pausedBy.name, date })
    : t('pausedAt', { date });
}

// Pausing turns people away, so it asks first, with room for a note;
// resuming only restores normal.
function openDialog(feature: PausableFeature, current?: FeaturePauseDetails) {
  quasar
    .dialog({
      component: FeaturePauseDialog,
      componentProps: {
        label: t(`feature.${feature}.label`),
        description: t(`feature.${feature}.description`),
        initialNote: current?.note ?? null,
        editing: current !== undefined,
      },
    })
    .onOk((note: Translatable | null) => {
      void pause(feature, note, current !== undefined);
    });
}

// Also edits the note of a pause in place: the server keeps who paused it.
async function pause(
  feature: PausableFeature,
  note: Translatable | null,
  editing: boolean,
) {
  await mutate(
    editing ? 'editNote' : 'pause',
    () => api.pauseFeature(feature, note),
    {
      feedback: 'result',
      apply: (current, result) => [
        ...current.filter((pause) => pause.feature !== feature),
        result,
      ],
    },
  );
  // The rest of the app reads the public list; this admin is part of it.
  void featurePauseStore.refresh();
}

async function resume(feature: PausableFeature) {
  await mutate('resume', () => api.resumeFeature(feature), {
    feedback: 'result',
    apply: (current) => current.filter((pause) => pause.feature !== feature),
  });
  void featurePauseStore.refresh();
}
</script>

<style scoped lang="scss">
// Clips the rows to the rounded border.
.feature-pause-page__list {
  overflow: hidden;
}

.feature-pause-page {
  max-width: 960px;
  margin: 0 auto;
  width: 100%;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Paused features'
subtitle: 'Pause a self-service feature for the whole instance, for example during a spam wave or when resources run short. Everything already stored keeps working.'
paused: 'Paused'
pausedBy: 'Paused by {name} on {date}'
pausedAt: 'Paused on {date}'
note: 'Note: {note}'

action:
  pause: 'Pause'
  resume: 'Resume'
  editNote: 'Edit note'

feature:
  signup:
    label: 'Sign-up'
    description: 'Nobody can create a new account. Signing in, password resets and accounts created by administrators keep working.'
  registrations:
    label: 'Registrations'
    description: 'Nobody can register for an event. Event managers can still add registrations by hand.'
  organizations:
    label: 'New organizations'
    description: 'Nobody can create a new organization. Existing organizations and their verification keep working.'
  newsletterSignups:
    label: 'Newsletter sign-ups'
    description: 'Nobody can subscribe through a public newsletter page. Confirmation and unsubscribe links keep working.'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Pausierte Funktionen'
subtitle: 'Pausiere eine Selbstbedienungsfunktion für die gesamte Instanz, zum Beispiel bei einer Spamwelle oder knappen Ressourcen. Alles bereits Gespeicherte funktioniert weiter.'
paused: 'Pausiert'
pausedBy: 'Pausiert von {name} am {date}'
pausedAt: 'Pausiert am {date}'
note: 'Hinweis: {note}'

action:
  pause: 'Pausieren'
  resume: 'Fortsetzen'
  editNote: 'Hinweis bearbeiten'

feature:
  signup:
    label: 'Registrierung'
    description: 'Niemand kann ein neues Konto erstellen. Anmelden, Passwort zurücksetzen und von Administratoren angelegte Konten funktionieren weiter.'
  registrations:
    label: 'Anmeldungen'
    description: 'Niemand kann sich für eine Veranstaltung anmelden. Veranstaltungsverwaltende können Anmeldungen weiterhin von Hand hinzufügen.'
  organizations:
    label: 'Neue Organisationen'
    description: 'Niemand kann eine neue Organisation erstellen. Bestehende Organisationen und ihre Verifizierung funktionieren weiter.'
  newsletterSignups:
    label: 'Newsletter-Anmeldungen'
    description: 'Niemand kann sich über eine öffentliche Newsletter-Seite anmelden. Bestätigungs- und Abmeldelinks funktionieren weiter.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Fonctions suspendues'
subtitle: "Suspends une fonction en libre-service pour toute l'instance, par exemple lors d'une vague de spam ou quand les ressources manquent. Tout ce qui est déjà enregistré continue de fonctionner."
paused: 'Suspendue'
pausedBy: 'Suspendue par {name} le {date}'
pausedAt: 'Suspendue le {date}'
note: 'Note : {note}'

action:
  pause: 'Suspendre'
  resume: 'Reprendre'
  editNote: 'Modifier la note'

feature:
  signup:
    label: 'Création de compte'
    description: 'Personne ne peut créer de nouveau compte. La connexion, la réinitialisation du mot de passe et les comptes créés par les administrateurs continuent de fonctionner.'
  registrations:
    label: 'Inscriptions'
    description: "Personne ne peut s'inscrire à un événement. Les gestionnaires d'événement peuvent toujours ajouter des inscriptions à la main."
  organizations:
    label: 'Nouvelles organisations'
    description: 'Personne ne peut créer de nouvelle organisation. Les organisations existantes et leur vérification continuent de fonctionner.'
  newsletterSignups:
    label: 'Inscriptions à la newsletter'
    description: "Personne ne peut s'abonner via une page publique de newsletter. Les liens de confirmation et de désabonnement continuent de fonctionner."
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Wstrzymane funkcje'
subtitle: 'Wstrzymaj funkcję samoobsługową dla całej instancji, na przykład podczas fali spamu lub gdy brakuje zasobów. Wszystko, co już zapisano, działa dalej.'
paused: 'Wstrzymane'
pausedBy: 'Wstrzymane przez {name} dnia {date}'
pausedAt: 'Wstrzymane dnia {date}'
note: 'Notatka: {note}'

action:
  pause: 'Wstrzymaj'
  resume: 'Wznów'
  editNote: 'Edytuj notatkę'

feature:
  signup:
    label: 'Zakładanie kont'
    description: 'Nikt nie może założyć nowego konta. Logowanie, resetowanie hasła i konta tworzone przez administratorów działają dalej.'
  registrations:
    label: 'Zgłoszenia'
    description: 'Nikt nie może zgłosić się na wydarzenie. Menedżerowie wydarzeń nadal mogą dodawać zgłoszenia ręcznie.'
  organizations:
    label: 'Nowe organizacje'
    description: 'Nikt nie może utworzyć nowej organizacji. Istniejące organizacje i ich weryfikacja działają dalej.'
  newsletterSignups:
    label: 'Zapisy do newslettera'
    description: 'Nikt nie może zapisać się przez publiczną stronę newslettera. Linki potwierdzające i wypisujące działają dalej.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Pozastavené funkce'
subtitle: 'Pozastav samoobslužnou funkci pro celou instanci, například při vlně spamu nebo když docházejí prostředky. Vše, co je už uložené, funguje dál.'
paused: 'Pozastaveno'
pausedBy: 'Pozastavil(a) {name} dne {date}'
pausedAt: 'Pozastaveno dne {date}'
note: 'Poznámka: {note}'

action:
  pause: 'Pozastavit'
  resume: 'Obnovit'
  editNote: 'Upravit poznámku'

feature:
  signup:
    label: 'Zakládání účtů'
    description: 'Nikdo nemůže vytvořit nový účet. Přihlášení, obnovení hesla a účty vytvořené administrátory fungují dál.'
  registrations:
    label: 'Přihlášky'
    description: 'Nikdo se nemůže přihlásit na akci. Správci akcí mohou přihlášky dál přidávat ručně.'
  organizations:
    label: 'Nové organizace'
    description: 'Nikdo nemůže vytvořit novou organizaci. Stávající organizace a jejich ověřování fungují dál.'
  newsletterSignups:
    label: 'Přihlášky k newsletteru'
    description: 'Nikdo se nemůže přihlásit k odběru přes veřejnou stránku newsletteru. Potvrzovací a odhlašovací odkazy fungují dál.'
</i18n>
