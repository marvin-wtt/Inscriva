<template>
  <!-- What the form check found (`formDataCoverage`): hints, nothing is
       refused. Picking a question closes it and selects that question. -->
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      icon="fact_check"
      :width="520"
      no-form
      @cancel="onDialogCancel"
    >
      <q-list
        class="q-mx-n-md"
        data-test="form-check-list"
      >
        <template v-if="coverage.missing.length > 0">
          <q-item-label header>{{ t('section.missing') }}</q-item-label>
          <q-item
            v-for="tag in coverage.missing"
            :key="tag"
            :data-test="`form-check-missing-${tag}`"
          >
            <q-item-section avatar>
              <q-icon
                name="warning"
                color="warning"
              />
            </q-item-section>
            <q-item-section>
              <q-item-label>{{ t(`missing.${tag}`) }}</q-item-label>
              <q-item-label caption>{{ t(`effect.${tag}`) }}</q-item-label>
              <q-item-label caption>
                {{ canAdd ? t('howTo.tag') : t('howTo.restricted') }}
              </q-item-label>
              <div
                v-if="canAdd"
                class="q-mt-sm"
              >
                <m-btn
                  :label="t('add')"
                  icon="add"
                  primary
                  tonal
                  rounded
                  no-caps
                  size="sm"
                  :data-test="`form-check-add-${tag}`"
                  @click="onDialogOK({ kind: 'add', tag })"
                />
              </div>
            </q-item-section>
          </q-item>
        </template>

        <template v-if="coverage.questions.length > 0">
          <q-item-label header>
            {{ t('section.questions') }}
            <div class="text-caption q-mt-xs">{{ t('howTo.question') }}</div>
          </q-item-label>
          <q-item
            v-for="(issue, index) in coverage.questions"
            :key="index"
            clickable
            :data-test="`form-check-question-${issue.question.name}`"
            @click="onDialogOK({ kind: 'select', issue })"
          >
            <q-item-section avatar>
              <q-icon
                name="error_outline"
                color="warning"
              />
            </q-item-section>
            <q-item-section>
              <q-item-label>{{ titleOf(issue) }}</q-item-label>
              <q-item-label caption>
                {{ t(`kind.${issue.kind}`) }}
                <!-- Tells apart questions sharing a title, as a parent's email. -->
                <template v-if="sharedTitles.has(titleOf(issue))">
                  · {{ issue.element.name }}
                </template>
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-icon name="chevron_right" />
            </q-item-section>
          </q-item>
        </template>

        <template v-if="coverage.uncollected.length > 0">
          <q-item-label header>{{ t('section.uncollected') }}</q-item-label>
          <q-item
            v-for="data in coverage.uncollected"
            :key="data"
            :data-test="`form-check-uncollected-${data}`"
          >
            <q-item-section avatar>
              <q-icon
                name="info_outline"
                color="on-surface-variant"
              />
            </q-item-section>
            <q-item-section>
              <q-item-label>{{ t(`data.${data}`) }}</q-item-label>
              <q-item-label caption>{{ t(`effect.${data}`) }}</q-item-label>
            </q-item-section>
          </q-item>
        </template>

        <template v-if="coverage.unaskedLanguages.length > 0">
          <q-item-label header>
            {{ t('section.unaskedLanguages') }}
          </q-item-label>
          <q-item data-test="form-check-unasked-languages">
            <q-item-section avatar>
              <q-icon
                name="translate"
                color="on-surface-variant"
              />
            </q-item-section>
            <q-item-section>
              <q-item-label>{{ unaskedLanguageNames }}</q-item-label>
              <q-item-label caption>
                {{ t('effect.unaskedLanguages') }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </template>
      </q-list>

      <template #actions>
        <m-btn
          :label="t('close')"
          primary
          text
          rounded
          @click="onDialogCancel"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import type {
  DataQuestionIssue,
  FormDataCoverage,
} from '@inscriva/common/form';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import { languageName } from '@inscriva/common/utils';

const { coverage, canAdd } = defineProps<{
  coverage: FormDataCoverage;
  /** Whether a question may be added; not under restricted access. */
  canAdd: boolean;
}>();

const titleOf = ({ element }: DataQuestionIssue) =>
  element.title || element.name;

const sharedTitles = computed<Set<string>>(() => {
  const titles = coverage.questions.map(titleOf);
  return new Set(titles.filter((title, i) => titles.indexOf(title) !== i));
});

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const { t, locale } = useI18n();

const unaskedLanguageNames = computed<string>(() =>
  coverage.unaskedLanguages
    .map((code) => languageName(code, locale.value))
    .join(', '),
);
</script>

<i18n lang="yaml" locale="en">
title: 'Form check'
close: 'Close'
add: 'Add question'
howTo:
  tag: 'Add a question for it, or tag an existing one: select the question, then set “Data Tag” in the “Registration” tab of its settings (Standard mode).'
  restricted: 'Registrations already exist, so the editor is open with restricted access. Open it with full access to add or tag a question.'
  question: 'Pick one to see its note and what to change.'
section:
  missing: 'Not collected'
  questions: 'Questions to check'
  uncollected: 'Not asked for'
  unaskedLanguages: 'Group languages not asked'
missing:
  first_name: 'No question asks for the first name'
  last_name: 'No question asks for the last name'
  email: 'No question asks for an email address'
kind:
  optional: 'May be left empty'
  hidden: 'Hidden, so never answered'
  duplicate: 'Never read: an earlier question is always answered'
  unknown: 'Tagged with unknown data'
  legacy: 'The “Name” tag fills no column'
data:
  date_of_birth: 'Date of birth'
  gender: 'Gender'
  role: 'Role'
  address: 'Address'
  phone: 'Phone number'
  language_skills: 'Language skills'
effect:
  first_name: 'Lists, rooms, chores and finances show registrations without a name.'
  last_name: 'Registrations with the same first name are hard to tell apart.'
  email: 'No confirmation or other email reaches the registrants.'
  date_of_birth: 'No ages in the room planner and the demographics.'
  gender: 'No gender in the room planner and the demographics.'
  role: 'Everyone counts as a participant.'
  address: 'No address in the registration details and emails.'
  phone: 'No phone number in the registration details and emails.'
  language_skills: 'No language skills in the details and the dashboard.'
  unaskedLanguages: 'Add them to the language skills question, under “Languages”.'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Formularprüfung'
close: 'Schließen'
add: 'Frage hinzufügen'
howTo:
  tag: 'Füge eine Frage dafür hinzu oder verknüpfe eine bestehende: Wähle die Frage aus und setze in ihren Einstellungen im Reiter „Anmeldung“ den „Daten-Tag“ (Modus Standard).'
  restricted: 'Es gibt schon Anmeldungen, deshalb ist der Editor mit eingeschränktem Zugriff geöffnet. Öffne ihn mit vollem Zugriff, um eine Frage hinzuzufügen oder zu verknüpfen.'
  question: 'Wähle eine aus, um ihren Hinweis und die nötige Änderung zu sehen.'
section:
  missing: 'Nicht erfasst'
  questions: 'Zu prüfende Fragen'
  uncollected: 'Nicht abgefragt'
  unaskedLanguages: 'Nicht abgefragte Gruppensprachen'
missing:
  first_name: 'Keine Frage erfasst den Vornamen'
  last_name: 'Keine Frage erfasst den Nachnamen'
  email: 'Keine Frage erfasst eine E-Mail-Adresse'
kind:
  optional: 'Kann leer bleiben'
  hidden: 'Ausgeblendet, wird also nie beantwortet'
  duplicate: 'Wird nie gelesen: eine frühere Frage wird immer beantwortet'
  unknown: 'Mit unbekannten Daten verknüpft'
  legacy: 'Die Verknüpfung „Name“ füllt keine Spalte'
data:
  date_of_birth: 'Geburtsdatum'
  gender: 'Geschlecht'
  role: 'Rolle'
  address: 'Adresse'
  phone: 'Telefonnummer'
  language_skills: 'Sprachkenntnisse'
effect:
  first_name: 'Listen, Zimmer, Dienste und Finanzen zeigen Anmeldungen ohne Namen.'
  last_name: 'Anmeldungen mit gleichem Vornamen sind schwer zu unterscheiden.'
  email: 'Keine Bestätigung und keine andere E-Mail erreicht die Angemeldeten.'
  date_of_birth: 'Kein Alter im Raumplaner und in der Demografie.'
  gender: 'Kein Geschlecht im Raumplaner und in der Demografie.'
  role: 'Alle zählen als Teilnehmende.'
  address: 'Keine Adresse in den Anmeldedetails und E-Mails.'
  phone: 'Keine Telefonnummer in den Anmeldedetails und E-Mails.'
  language_skills: 'Keine Sprachkenntnisse in den Details und im Dashboard.'
  unaskedLanguages: 'Füge sie der Frage zu Sprachkenntnissen unter „Sprachen“ hinzu.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Vérification du formulaire'
close: 'Fermer'
add: 'Ajouter une question'
howTo:
  tag: 'Ajoutez une question pour cela, ou associez une question existante : sélectionnez-la, puis définissez « Étiquette de données » dans l’onglet « Inscription » de ses paramètres (mode Standard).'
  restricted: 'Des inscriptions existent déjà, l’éditeur est donc ouvert en accès restreint. Ouvrez-le en accès complet pour ajouter ou associer une question.'
  question: 'Choisissez-en une pour voir sa remarque et ce qu’il faut changer.'
section:
  missing: 'Non collecté'
  questions: 'Questions à vérifier'
  uncollected: 'Non demandé'
  unaskedLanguages: 'Langues des groupes non demandées'
missing:
  first_name: 'Aucune question ne demande le prénom'
  last_name: 'Aucune question ne demande le nom'
  email: 'Aucune question ne demande d’adresse e-mail'
kind:
  optional: 'Peut rester vide'
  hidden: 'Masquée, donc jamais répondue'
  duplicate: 'Jamais lue : une question précédente est toujours répondue'
  unknown: 'Associée à des données inconnues'
  legacy: 'L’association « Nom » ne remplit aucune colonne'
data:
  date_of_birth: 'Date de naissance'
  gender: 'Genre'
  role: 'Rôle'
  address: 'Adresse'
  phone: 'Numéro de téléphone'
  language_skills: 'Compétences linguistiques'
effect:
  first_name: 'Les listes, chambres, tâches et finances affichent les inscriptions sans nom.'
  last_name: 'Les inscriptions avec le même prénom sont difficiles à distinguer.'
  email: 'Aucune confirmation ni autre e-mail n’atteint les inscrits.'
  date_of_birth: 'Pas d’âge dans le plan des chambres ni dans la démographie.'
  gender: 'Pas de genre dans le plan des chambres ni dans la démographie.'
  role: 'Tout le monde compte comme participant.'
  address: 'Pas d’adresse dans les détails d’inscription ni dans les e-mails.'
  phone: 'Pas de numéro de téléphone dans les détails d’inscription ni dans les e-mails.'
  language_skills: 'Pas de compétences linguistiques dans les détails ni dans le tableau de bord.'
  unaskedLanguages: 'Ajoutez-les à la question sur les compétences linguistiques, sous « Langues ».'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Sprawdzenie formularza'
close: 'Zamknij'
add: 'Dodaj pytanie'
howTo:
  tag: 'Dodaj pytanie o to lub powiąż istniejące: wybierz pytanie, a następnie ustaw „Tag danych” na karcie „Zgłoszenie” w jego ustawieniach (tryb Standardowy).'
  restricted: 'Istnieją już zgłoszenia, więc edytor jest otwarty z ograniczonym dostępem. Otwórz go z pełnym dostępem, aby dodać lub powiązać pytanie.'
  question: 'Wybierz jedno, aby zobaczyć uwagę i co zmienić.'
section:
  missing: 'Niezbierane'
  questions: 'Pytania do sprawdzenia'
  uncollected: 'Niepytane'
  unaskedLanguages: 'Języki grup, o które nie pytamy'
missing:
  first_name: 'Żadne pytanie nie pyta o imię'
  last_name: 'Żadne pytanie nie pyta o nazwisko'
  email: 'Żadne pytanie nie pyta o adres e-mail'
kind:
  optional: 'Może pozostać puste'
  hidden: 'Ukryte, więc nigdy nie ma odpowiedzi'
  duplicate: 'Nigdy nie odczytywane: wcześniejsze pytanie zawsze ma odpowiedź'
  unknown: 'Powiązane z nieznanymi danymi'
  legacy: 'Powiązanie „Imię i nazwisko” nie wypełnia żadnej kolumny'
data:
  date_of_birth: 'Data urodzenia'
  gender: 'Płeć'
  role: 'Rola'
  address: 'Adres'
  phone: 'Numer telefonu'
  language_skills: 'Znajomość języków'
effect:
  first_name: 'Listy, pokoje, dyżury i finanse pokazują zgłoszenia bez imienia.'
  last_name: 'Zgłoszenia z tym samym imieniem trudno odróżnić.'
  email: 'Żadne potwierdzenie ani inny e-mail nie dotrze do zgłoszonych.'
  date_of_birth: 'Brak wieku w planie pokoi i w demografii.'
  gender: 'Brak płci w planie pokoi i w demografii.'
  role: 'Wszyscy liczą się jako uczestnicy.'
  address: 'Brak adresu w szczegółach zgłoszenia i w e-mailach.'
  phone: 'Brak numeru telefonu w szczegółach zgłoszenia i w e-mailach.'
  language_skills: 'Brak znajomości języków w szczegółach i na pulpicie.'
  unaskedLanguages: 'Dodaj je do pytania o znajomość języków w polu „Języki”.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Kontrola formuláře'
close: 'Zavřít'
add: 'Přidat otázku'
howTo:
  tag: 'Přidejte pro to otázku, nebo propojte existující: vyberte otázku a v jejím nastavení na kartě „Přihláška“ nastavte „Datový štítek“ (režim Standardní).'
  restricted: 'Přihlášky už existují, proto je editor otevřen s omezeným přístupem. Otevřete jej s plným přístupem, abyste mohli otázku přidat nebo propojit.'
  question: 'Vyberte jednu a uvidíte její upozornění a co změnit.'
section:
  missing: 'Nezjišťováno'
  questions: 'Otázky ke kontrole'
  uncollected: 'Nedotazováno'
  unaskedLanguages: 'Nedotazované jazyky skupin'
missing:
  first_name: 'Žádná otázka se neptá na jméno'
  last_name: 'Žádná otázka se neptá na příjmení'
  email: 'Žádná otázka se neptá na e-mailovou adresu'
kind:
  optional: 'Může zůstat prázdná'
  hidden: 'Skrytá, takže nikdy nezodpovězená'
  duplicate: 'Nikdy se nečte: dřívější otázka je vždy zodpovězena'
  unknown: 'Propojena s neznámými údaji'
  legacy: 'Propojení „Jméno“ nevyplňuje žádný sloupec'
data:
  date_of_birth: 'Datum narození'
  gender: 'Pohlaví'
  role: 'Role'
  address: 'Adresa'
  phone: 'Telefonní číslo'
  language_skills: 'Jazykové znalosti'
effect:
  first_name: 'Seznamy, pokoje, služby a finance zobrazují přihlášky bez jména.'
  last_name: 'Přihlášky se stejným jménem se těžko rozlišují.'
  email: 'K přihlášeným se nedostane žádné potvrzení ani jiný e-mail.'
  date_of_birth: 'Žádný věk v plánu pokojů ani v demografii.'
  gender: 'Žádné pohlaví v plánu pokojů ani v demografii.'
  role: 'Všichni se počítají jako účastníci.'
  address: 'Žádná adresa v detailech přihlášky ani v e-mailech.'
  phone: 'Žádné telefonní číslo v detailech přihlášky ani v e-mailech.'
  language_skills: 'Žádné jazykové znalosti v podrobnostech ani na přehledu.'
  unaskedLanguages: 'Přidejte je k otázce na jazykové znalosti v poli „Jazyky“.'
</i18n>
