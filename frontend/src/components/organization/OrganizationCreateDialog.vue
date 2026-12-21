<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="t('description')"
      :width="640"
      no-form
      @cancel="onDialogCancel"
    >
      <feature-paused-notice
        v-if="paused"
        feature="organizations"
        class="q-mb-md"
      />
      <q-stepper
        v-model="step"
        data-test="organization-stepper"
        vertical
        color="primary"
        animated
        flat
        class="organization-stepper bg-transparent q-pt-none"
      >
        <event-edit-step
          v-model="step"
          :name="1"
          :title="t('section.identity')"
          icon="contact_mail"
        >
          <q-input
            v-model="data.name"
            data-test="organization-name"
            :label="t('field.name')"
            :hint="t('hint.name')"
            :rules="[required]"
            color="primary"
            hide-bottom-space
            autofocus
            rounded
            outlined
          />

          <div class="row q-col-gutter-sm">
            <q-input
              v-model="data.contactEmail"
              data-test="organization-contactEmail"
              :label="t('field.contactEmail')"
              type="email"
              :rules="[required]"
              color="primary"
              hide-bottom-space
              rounded
              outlined
              class="col-12 col-sm-6"
            />
            <q-input
              v-model="data.phone"
              :label="t('field.phone')"
              color="primary"
              hide-bottom-space
              rounded
              outlined
              class="col-12 col-sm-6"
            />
          </div>

          <q-input
            v-model="data.website"
            :label="t('field.website')"
            :rules="[website]"
            type="url"
            inputmode="url"
            placeholder="https://"
            color="primary"
            hide-bottom-space
            rounded
            outlined
            @blur="data.website = normalizeWebsiteUrl(data.website ?? '')"
          />
        </event-edit-step>

        <event-edit-step
          v-model="step"
          :name="2"
          :title="t('section.registration')"
          icon="apartment"
        >
          <q-input
            v-model="data.addressStreet"
            data-test="organization-addressStreet"
            :label="t('field.addressStreet')"
            :rules="[required]"
            color="primary"
            hide-bottom-space
            rounded
            outlined
          />

          <div class="row q-col-gutter-sm">
            <q-input
              v-model="data.addressZipCode"
              data-test="organization-addressZipCode"
              :label="t('field.addressZipCode')"
              :rules="[required]"
              color="primary"
              hide-bottom-space
              rounded
              outlined
              class="col-4"
            />
            <q-input
              v-model="data.addressCity"
              data-test="organization-addressCity"
              :label="t('field.addressCity')"
              :rules="[required]"
              color="primary"
              hide-bottom-space
              rounded
              outlined
              class="col-8"
            />
          </div>

          <div class="row q-col-gutter-sm">
            <country-select
              v-model="data.country"
              data-test="organization-country"
              :label="t('field.country')"
              :countries="EEA_COUNTRY_CODES"
              :rules="[required]"
              class="col-12 col-sm-6"
              hide-bottom-space
              rounded
              outlined
            />
            <q-input
              v-model="data.registrationNumber"
              :label="t('field.registrationNumber')"
              :hint="t('hint.registrationNumber')"
              color="primary"
              hide-bottom-space
              rounded
              outlined
              class="col-12 col-sm-6"
            />
          </div>

          <q-input
            v-model="data.verificationNote"
            :label="t('field.verificationNote')"
            type="textarea"
            rows="2"
            color="primary"
            rounded
            outlined
          />
        </event-edit-step>

        <event-edit-step
          v-model="step"
          :name="3"
          :title="t('section.agreements')"
          icon="handshake"
          last
          :finish-label="t('action.create')"
          :next-disabled="paused || agreementsLoading || agreementsFailed"
          @next-step="onSubmit"
        >
          <!-- Without the versions in force the server would refuse the
               organization, so a failed load replaces the checkboxes and
               disables Create until a retry succeeds. -->
          <div
            v-if="agreementsFailed"
            class="agreements-error row items-center no-wrap q-gutter-x-sm rounded-md bg-error-container text-on-error-container"
          >
            <q-icon
              name="error_outline"
              size="20px"
            />
            <span class="col text-body2">{{ t('agreementsFailed') }}</span>
            <m-btn
              :label="t('action.retry')"
              icon="refresh"
              :loading="agreementsLoading"
              text
              no-caps
              @click="loadAgreements"
            />
          </div>

          <q-field
            v-for="item in agreementsFailed ? [] : shownKeys"
            :key="item"
            :model-value="isAccepted(item)"
            :rules="[(val: boolean) => val || t('rule.accept')]"
            color="on-surface"
            borderless
            dense
            hide-bottom-space
          >
            <q-checkbox
              :model-value="isAccepted(item)"
              @update:model-value="(val: boolean) => setAccepted(item, val)"
              :data-test="`organization-accept-${item}`"
              color="primary"
            >
              <i18n-t
                :keypath="`agreement.${item}`"
                tag="span"
              >
                <template #name>
                  <strong>{{ data.name }}</strong>
                </template>
                <template #link>
                  <a
                    v-if="item !== 'authority'"
                    :href="linkOf(item)"
                    target="_blank"
                    rel="noopener"
                    class="text-primary"
                    @click.stop
                  >
                    {{ t(`document.${item}`) }}
                  </a>
                </template>
              </i18n-t>
            </q-checkbox>
          </q-field>

          <!-- Publishing the privacy notice submits the organization, and that
               notice can only be written once it exists — so the next step is
               stated here rather than discovered later. -->
          <div class="privacy-note rounded-md">
            <q-icon
              name="privacy_tip"
              size="20px"
            />
            <span class="text-body2">{{ t('privacyNote') }}</span>
          </div>
        </event-edit-step>
      </q-stepper>

      <q-inner-loading :showing="loading" />
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useOrganizationsStore } from '@/stores/organizations-store';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import FeaturePausedNotice from '@/components/common/FeaturePausedNotice.vue';
import { useFeaturePauseStore } from '@/stores/feature-pause-store';
import CountrySelect from '@/components/common/inputs/CountrySelect.vue';
import EventEditStep from '@/components/event/settings/create/EventEditStep.vue';
import { EEA_COUNTRY_CODES } from '@inscriva/common/utils';
import { isValidWebsiteUrl, normalizeWebsiteUrl } from '@/utils/websiteUrl';
import {
  LEGAL_AGREEMENT_TYPES,
  type LegalDocumentVersion,
  type OrganizationCreateData,
} from '@inscriva/common/entities';
import { useLegalService } from '@/services/LegalService';

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const { t } = useI18n();
defineEmits([...useDialogPluginComponent.emits]);

const store = useOrganizationsStore();
const featurePauseStore = useFeaturePauseStore();
// The form stays readable, so nobody loses what they typed when it resumes.
const paused = computed(() => featurePauseStore.isPaused('organizations'));
const loading = ref<boolean>(false);
const step = ref<number>(1);

type AgreementKey = 'authority' | 'terms' | 'dpa';
const AGREEMENT_TYPES = {
  terms: 'TERMS_OF_SERVICE',
  dpa: 'DATA_PROCESSING_AGREEMENT',
} as const;
const router = useRouter();
const AGREEMENT_LINKS = {
  terms: router.resolve({ name: 'terms' }).href,
  dpa: router.resolve({ name: 'data-processing-agreement' }).href,
};

const accepted = reactive({ authority: false, terms: false, dpa: false });

// Only agreements the operator has published are offered and accepted.
const { fetchCurrentDocuments } = useLegalService();
const agreements = ref<LegalDocumentVersion[]>([]);
const agreementsFailed = ref<boolean>(false);
const agreementsLoading = ref<boolean>(false);

async function loadAgreements() {
  agreementsLoading.value = true;
  try {
    const current = await fetchCurrentDocuments();
    agreements.value = current.filter(({ type }) =>
      (LEGAL_AGREEMENT_TYPES as readonly string[]).includes(type),
    );
    agreementsFailed.value = false;
  } catch {
    agreementsFailed.value = true;
  } finally {
    agreementsLoading.value = false;
  }
}

void loadAgreements();

const isAccepted = (key: AgreementKey) => accepted[key];
const setAccepted = (key: AgreementKey, value: boolean) => {
  accepted[key] = value;
};
const linkOf = (key: AgreementKey) =>
  key === 'authority' ? undefined : AGREEMENT_LINKS[key];

const shownKeys = computed<AgreementKey[]>(() => [
  'authority',
  ...(['terms', 'dpa'] as const).filter((key) =>
    agreements.value.some(({ type }) => type === AGREEMENT_TYPES[key]),
  ),
]);

// The full dataset is collected up front: publishing the privacy notice later
// submits it for moderation without a second round of questions.
const data = ref<OrganizationCreateData>({
  name: '',
  contactEmail: '',
  phone: '',
  website: '',
  country: '',
  addressStreet: '',
  addressZipCode: '',
  addressCity: '',
  registrationNumber: '',
  verificationNote: '',
});

const required = (val?: string | null) => !!val || t('rule.required');
const website = (val?: string | null) =>
  !val?.trim() ||
  isValidWebsiteUrl(normalizeWebsiteUrl(val)) ||
  t('rule.website');

async function onSubmit() {
  // The last step advances the stepper before emitting; stay on it.
  step.value = 3;
  loading.value = true;
  try {
    const organization = await store.createData({
      ...data.value,
      phone: data.value.phone || null,
      website: normalizeWebsiteUrl(data.value.website ?? '') || null,
      registrationNumber: data.value.registrationNumber || null,
      verificationNote: data.value.verificationNote || null,
      acceptedVersionIds: Object.fromEntries(
        agreements.value.map(({ type, id }) => [type, id]),
      ),
      authorityConfirmed: true,
    });

    onDialogOK(organization);
  } finally {
    loading.value = false;
  }
}
</script>

<style lang="scss" scoped>
.agreements-error {
  padding: 8px 8px 8px 14px;
}

// The stepper's own tab padding doubles the card body's; align the step icons
// with the title instead.
.organization-stepper {
  margin-inline: -16px;
}

.privacy-note {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  background: var(--md3-secondary-container);
  color: var(--md3-on-secondary-container);
}
</style>

<i18n lang="yaml" locale="en">
title: 'Create organization'
description: 'Your organization is reviewed before it can publish events or send newsletters. You can start building an event straight away.'
privacyNote: 'It is submitted for verification once you publish its privacy notice. You can write it under Privacy as soon as the organization exists.'
section:
  identity: 'Contact'
  registration: 'Registered address'
  agreements: 'Agreements'
rule:
  required: 'This field is required'
  website: 'Enter a valid website address, e.g. https://example.com'
  accept: 'Please confirm to continue'
hint:
  name: 'The registered name of your organization'
  registrationNumber: 'As shown in the official register'
field:
  name: 'Organization name'
  contactEmail: 'Contact email'
  phone: 'Phone (optional)'
  website: 'Website (optional)'
  addressStreet: 'Street and number'
  addressZipCode: 'Postal code'
  addressCity: 'City'
  country: 'Country'
  registrationNumber: 'Registration number (optional)'
  verificationNote: 'Note for the reviewer (optional)'
agreement:
  authority: 'I confirm that I am authorised to act on behalf of {name}.'
  terms: 'I accept the {link} on behalf of {name}.'
  dpa: 'I accept the {link} on behalf of {name}.'
document:
  terms: 'Terms of Service'
  dpa: 'Data Processing Agreement'
action:
  retry: 'Retry'
  create: 'Create'
agreementsFailed: 'The agreements could not be loaded.'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Organisation erstellen'
description: 'Deine Organisation wird geprüft, bevor sie Veranstaltungen veröffentlichen oder Newsletter versenden kann. Eine Veranstaltung kannst du sofort anlegen.'
privacyNote: 'Sie wird zur Verifizierung eingereicht, sobald du ihre Datenschutzerklärung veröffentlichst. Du kannst sie unter Datenschutz verfassen, sobald die Organisation angelegt ist.'
section:
  identity: 'Kontakt'
  registration: 'Eingetragene Adresse'
  agreements: 'Vereinbarungen'
rule:
  required: 'Dieses Feld ist erforderlich'
  website: 'Gib eine gültige Webadresse ein, z. B. https://example.com'
  accept: 'Bitte bestätige, um fortzufahren'
hint:
  name: 'Der eingetragene Name deiner Organisation'
  registrationNumber: 'Wie im offiziellen Register angegeben'
field:
  name: 'Name der Organisation'
  contactEmail: 'Kontakt-E-Mail'
  phone: 'Telefon (optional)'
  website: 'Website (optional)'
  addressStreet: 'Straße und Hausnummer'
  addressZipCode: 'Postleitzahl'
  addressCity: 'Stadt'
  country: 'Land'
  registrationNumber: 'Registernummer (optional)'
  verificationNote: 'Hinweis für die Prüfung (optional)'
agreement:
  authority: 'Ich bestätige, dass ich berechtigt bin, im Namen von {name} zu handeln.'
  terms: 'Ich akzeptiere die {link} im Namen von {name}.'
  dpa: 'Ich akzeptiere den {link} im Namen von {name}.'
document:
  terms: 'Nutzungsbedingungen'
  dpa: 'Auftragsverarbeitungsvertrag'
action:
  retry: 'Erneut versuchen'
  create: 'Erstellen'
agreementsFailed: 'Die Vereinbarungen konnten nicht geladen werden.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Créer une organisation'
description: 'Ton organisation est vérifiée avant de pouvoir publier des événements ou envoyer des newsletters. Tu peux commencer à préparer un événement immédiatement.'
privacyNote: 'Elle est soumise à la vérification dès que tu publies sa politique de confidentialité. Tu peux la rédiger sous Confidentialité dès que l’organisation existe.'
section:
  identity: 'Contact'
  registration: 'Adresse enregistrée'
  agreements: 'Accords'
rule:
  required: 'Ce champ est requis'
  website: 'Saisis une adresse web valide, p. ex. https://example.com'
  accept: 'Confirme pour continuer'
hint:
  name: 'Le nom enregistré de ton organisation'
  registrationNumber: 'Tel qu’indiqué au registre officiel'
field:
  name: "Nom de l'organisation"
  contactEmail: 'E-mail de contact'
  phone: 'Téléphone (optionnel)'
  website: 'Site web (optionnel)'
  addressStreet: 'Rue et numéro'
  addressZipCode: 'Code postal'
  addressCity: 'Ville'
  country: 'Pays'
  registrationNumber: "Numéro d'enregistrement (optionnel)"
  verificationNote: 'Note pour le vérificateur (optionnel)'
agreement:
  authority: 'Je confirme être autorisé·e à agir au nom de {name}.'
  terms: 'J’accepte les {link} au nom de {name}.'
  dpa: 'J’accepte l’{link} au nom de {name}.'
document:
  terms: 'Conditions d’utilisation'
  dpa: 'Accord de traitement des données'
action:
  retry: 'Réessayer'
  create: 'Créer'
agreementsFailed: 'Les accords n’ont pas pu être chargés.'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Utwórz organizację'
description: 'Twoja organizacja zostanie sprawdzona, zanim będzie mogła publikować wydarzenia lub wysyłać newslettery. Wydarzenie możesz zacząć przygotowywać od razu.'
privacyNote: 'Zostanie zgłoszona do weryfikacji, gdy opublikujesz jej informację o ochronie danych. Możesz ją przygotować w sekcji Prywatność, gdy tylko organizacja powstanie.'
section:
  identity: 'Kontakt'
  registration: 'Adres rejestrowy'
  agreements: 'Umowy'
rule:
  required: 'To pole jest wymagane'
  website: 'Podaj prawidłowy adres strony, np. https://example.com'
  accept: 'Potwierdź, aby kontynuować'
hint:
  name: 'Zarejestrowana nazwa Twojej organizacji'
  registrationNumber: 'Zgodnie z oficjalnym rejestrem'
field:
  name: 'Nazwa organizacji'
  contactEmail: 'E-mail kontaktowy'
  phone: 'Telefon (opcjonalnie)'
  website: 'Strona internetowa (opcjonalnie)'
  addressStreet: 'Ulica i numer'
  addressZipCode: 'Kod pocztowy'
  addressCity: 'Miasto'
  country: 'Kraj'
  registrationNumber: 'Numer rejestrowy (opcjonalnie)'
  verificationNote: 'Uwaga dla weryfikatora (opcjonalnie)'
agreement:
  authority: 'Potwierdzam, że jestem upoważniony(-a) do działania w imieniu {name}.'
  terms: 'Akceptuję {link} w imieniu {name}.'
  dpa: 'Akceptuję {link} w imieniu {name}.'
document:
  terms: 'Warunki korzystania'
  dpa: 'Umowę powierzenia przetwarzania danych'
action:
  retry: 'Spróbuj ponownie'
  create: 'Utwórz'
agreementsFailed: 'Nie udało się wczytać umów.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Vytvořit organizaci'
description: 'Tvoje organizace bude ověřena, než bude moci zveřejňovat akce nebo posílat newslettery. Akci můžeš začít připravovat hned.'
privacyNote: 'K ověření se odešle, jakmile zveřejníš její zásady ochrany osobních údajů. Můžeš je sepsat v sekci Soukromí, jakmile organizace vznikne.'
section:
  identity: 'Kontakt'
  registration: 'Registrovaná adresa'
  agreements: 'Smlouvy'
rule:
  required: 'Toto pole je povinné'
  website: 'Zadej platnou webovou adresu, např. https://example.com'
  accept: 'Pro pokračování potvrď'
hint:
  name: 'Registrovaný název tvé organizace'
  registrationNumber: 'Jak je uvedeno v oficiálním rejstříku'
field:
  name: 'Název organizace'
  contactEmail: 'Kontaktní e-mail'
  phone: 'Telefon (volitelné)'
  website: 'Web (volitelné)'
  addressStreet: 'Ulice a číslo'
  addressZipCode: 'PSČ'
  addressCity: 'Město'
  country: 'Země'
  registrationNumber: 'Registrační číslo (volitelné)'
  verificationNote: 'Poznámka pro ověřovatele (volitelné)'
agreement:
  authority: 'Potvrzuji, že jsem oprávněn(a) jednat jménem {name}.'
  terms: 'Přijímám {link} jménem {name}.'
  dpa: 'Přijímám {link} jménem {name}.'
document:
  terms: 'Podmínky užívání'
  dpa: 'Smlouvu o zpracování osobních údajů'
action:
  retry: 'Zkusit znovu'
  create: 'Vytvořit'
agreementsFailed: 'Smlouvy se nepodařilo načíst.'
</i18n>
