<template>
  <q-page class="row justify-center items-center q-pa-md">
    <q-card
      flat
      bordered
      class="col-12 signup-card"
    >
      <q-card-section
        v-if="state === 'loading'"
        class="text-center q-pa-xl"
      >
        <q-spinner
          color="primary"
          size="3em"
        />
      </q-card-section>

      <template v-else-if="state === 'form' && info">
        <q-card-section class="q-pa-lg q-pb-none">
          <div class="text-overline text-on-surface-variant">
            {{ info.organizationName }}
          </div>
          <h1 class="text-h5 text-weight-medium q-my-none">
            {{ info.newsletterName }}
          </h1>
          <p
            v-if="info.description"
            class="text-body2 text-on-surface-variant q-mt-sm q-mb-none signup-description"
          >
            {{ info.description }}
          </p>
        </q-card-section>

        <q-card-section
          v-if="featurePauseStore.isPaused('newsletterSignups')"
          class="q-pa-lg"
        >
          <feature-paused-notice feature="newsletterSignups" />
        </q-card-section>

        <q-form
          v-else
          class="q-pa-lg column q-gutter-md"
          data-test="newsletter-signup-form"
          @submit="submit"
        >
          <q-input
            v-model="email"
            :label="t('email.label')"
            :rules="[
              (val?: string) => !!val?.trim() || t('email.required'),
              (val: string) => EMAIL_PATTERN.test(val) || t('email.invalid'),
            ]"
            :disable="submitting"
            type="email"
            autocomplete="email"
            data-test="email"
            hide-bottom-space
            outlined
            rounded
          />

          <q-input
            v-model="name"
            :label="t('name.label')"
            :disable="submitting"
            autocomplete="name"
            maxlength="255"
            data-test="name"
            outlined
            rounded
          />

          <q-field
            :model-value="consent"
            :rules="[(val: boolean) => val || t('consent.required')]"
            borderless
            dense
            hide-bottom-space
          >
            <q-checkbox
              v-model="consent"
              :disable="submitting"
              data-test="consent"
            >
              <span class="text-body2">
                {{
                  t('consent.label', {
                    organization: info.organizationName,
                    newsletter: info.newsletterName,
                  })
                }}
              </span>
            </q-checkbox>
          </q-field>

          <captcha-widget
            action="newsletter-signup"
            align="end"
          />

          <div
            v-if="submitError"
            class="text-negative text-body2"
            data-test="error"
          >
            {{ submitError }}
          </div>

          <div class="row justify-end">
            <m-btn
              :label="t('action.subscribe')"
              :loading="submitting"
              type="submit"
              icon="mail"
              primary
              no-caps
              data-test="submit"
            />
          </div>
        </q-form>
      </template>

      <!-- The same for every address: the page never tells whether someone is
           already on the list. -->
      <q-card-section
        v-else-if="state === 'sent'"
        class="text-center q-pa-xl"
        data-test="newsletter-signup-sent"
      >
        <q-icon
          name="mark_email_unread"
          color="primary"
          size="4rem"
          class="q-mb-md"
        />
        <div class="text-h6 text-weight-medium q-mb-sm">
          {{ t('sent.title') }}
        </div>
        <div class="text-body2 text-on-surface-variant">
          {{ t('sent.message', { email: submittedEmail }) }}
        </div>
      </q-card-section>

      <q-card-section
        v-else-if="state === 'unavailable'"
        class="text-center q-pa-xl"
        data-test="newsletter-signup-unavailable"
      >
        <q-icon
          name="unsubscribe"
          size="4rem"
          class="q-mb-md text-on-surface-variant"
        />
        <div class="text-h6 text-weight-medium q-mb-sm">
          {{ t('unavailable.title') }}
        </div>
        <div class="text-body2 text-on-surface-variant">
          {{ t('unavailable.message') }}
        </div>
      </q-card-section>

      <q-card-section
        v-else
        class="text-center q-pa-xl"
      >
        <q-icon
          name="cloud_off"
          color="negative"
          size="4rem"
          class="q-mb-md"
        />
        <div class="text-h6 text-weight-medium q-mb-sm">
          {{ t('error.title') }}
        </div>
        <div class="text-body2 text-on-surface-variant q-mb-lg">
          {{ t('error.message') }}
        </div>
        <m-btn
          :label="t('error.retry')"
          icon="refresh"
          primary
          no-caps
          @click="retry"
        />
      </q-card-section>
    </q-card>
  </q-page>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useMeta } from 'quasar';
import { isAPIServiceError, useAPIService } from '@/services/APIService';
import { useErrorExtractor } from '@/composables/errorText';
import CaptchaWidget from '@/components/common/CaptchaWidget.vue';
import type { NewsletterSignupInfo } from '@inscriva/common/entities';
import FeaturePausedNotice from '@/components/common/FeaturePausedNotice.vue';
import { useFeaturePauseStore } from '@/stores/feature-pause-store';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const { t, locale } = useI18n();
const route = useRoute();
const api = useAPIService();
const { extractErrorText } = useErrorExtractor();
const featurePauseStore = useFeaturePauseStore();

const newsletterId = route.params.newsletterId as string;

const state = ref<'loading' | 'form' | 'sent' | 'unavailable' | 'error'>(
  'loading',
);
const info = ref<NewsletterSignupInfo>();

const email = ref('');
const name = ref('');
const consent = ref(false);
const submitting = ref(false);
const submitError = ref<string | null>(null);
const submittedEmail = ref('');

useMeta(() => ({
  title: info.value?.newsletterName ?? t('title'),
  titleTemplate: (pageTitle) => `${pageTitle} | ${t('app_name')}`,
}));

async function load() {
  try {
    info.value = await api.fetchNewsletterSignup(newsletterId);
    state.value = 'form';
  } catch (error) {
    state.value =
      isAPIServiceError(error) && error.response?.status === 404
        ? 'unavailable'
        : 'error';
  }
}

async function submit() {
  submitting.value = true;
  submitError.value = null;
  try {
    await api.requestCsrfToken();
    await api.signupForNewsletter(newsletterId, {
      email: email.value.trim(),
      name: name.value.trim() || null,
      consent: true,
      locale: locale.value,
    });
    submittedEmail.value = email.value.trim();
    state.value = 'sent';
  } catch (error) {
    // Switched off while the page was open.
    if (isAPIServiceError(error) && error.response?.status === 404) {
      state.value = 'unavailable';
      return;
    }
    submitError.value = extractErrorText(error);
  } finally {
    submitting.value = false;
  }
}

function retry() {
  state.value = 'loading';
  void load();
}

void load();
</script>

<i18n lang="yaml" locale="en">
title: 'Newsletter sign-up'
email:
  label: 'Email address'
  required: 'Please enter your email address'
  invalid: 'Please enter a valid email address'
name:
  label: 'Name (optional)'
consent:
  label: 'I agree that {organization} sends me the newsletter "{newsletter}" by email. I can unsubscribe at any time using the link in every email.'
  required: 'Please agree to receive the newsletter'
action:
  subscribe: 'Subscribe'
sent:
  title: 'Check your inbox'
  message: 'We sent a confirmation link to {email}. Your subscription starts once you click it.'
unavailable:
  title: 'Sign-up not available'
  message: 'This newsletter does not take sign-ups here. Please contact its sender.'
error:
  title: 'Something went wrong'
  message: 'We could not reach the server. Please try again.'
  retry: 'Try again'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Newsletter-Anmeldung'
email:
  label: 'E-Mail-Adresse'
  required: 'Bitte gib deine E-Mail-Adresse ein'
  invalid: 'Bitte gib eine gültige E-Mail-Adresse ein'
name:
  label: 'Name (optional)'
consent:
  label: 'Ich bin einverstanden, dass {organization} mir den Newsletter „{newsletter}“ per E-Mail schickt. Ich kann mich jederzeit über den Link in jeder E-Mail abmelden.'
  required: 'Bitte stimme dem Erhalt des Newsletters zu'
action:
  subscribe: 'Abonnieren'
sent:
  title: 'Schau in dein Postfach'
  message: 'Wir haben einen Bestätigungslink an {email} geschickt. Dein Abonnement beginnt, sobald du ihn anklickst.'
unavailable:
  title: 'Anmeldung nicht möglich'
  message: 'Für diesen Newsletter ist hier keine Anmeldung möglich. Bitte wende dich an den Absender.'
error:
  title: 'Etwas ist schiefgelaufen'
  message: 'Der Server war nicht erreichbar. Bitte versuche es erneut.'
  retry: 'Erneut versuchen'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Inscription à la newsletter'
email:
  label: 'Adresse e-mail'
  required: 'Saisis ton adresse e-mail'
  invalid: 'Saisis une adresse e-mail valide'
name:
  label: 'Nom (optionnel)'
consent:
  label: 'J’accepte que {organization} m’envoie la newsletter « {newsletter} » par e-mail. Je peux me désinscrire à tout moment via le lien présent dans chaque e-mail.'
  required: 'Accepte de recevoir la newsletter'
action:
  subscribe: 'S’abonner'
sent:
  title: 'Vérifie ta boîte de réception'
  message: 'Nous avons envoyé un lien de confirmation à {email}. Ton abonnement commence dès que tu cliques dessus.'
unavailable:
  title: 'Inscription indisponible'
  message: 'Cette newsletter n’accepte pas d’inscriptions ici. Contacte son expéditeur.'
error:
  title: 'Une erreur est survenue'
  message: 'Impossible de joindre le serveur. Réessaie.'
  retry: 'Réessayer'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Zapis do newslettera'
email:
  label: 'Adres e-mail'
  required: 'Podaj swój adres e-mail'
  invalid: 'Podaj prawidłowy adres e-mail'
name:
  label: 'Imię i nazwisko (opcjonalnie)'
consent:
  label: 'Zgadzam się, aby {organization} wysyłała mi newsletter „{newsletter}” e-mailem. Mogę wypisać się w każdej chwili za pomocą linku w każdym e-mailu.'
  required: 'Wyraź zgodę na otrzymywanie newslettera'
action:
  subscribe: 'Zapisz się'
sent:
  title: 'Sprawdź skrzynkę odbiorczą'
  message: 'Wysłaliśmy link potwierdzający na adres {email}. Subskrypcja rozpocznie się po jego kliknięciu.'
unavailable:
  title: 'Zapis niedostępny'
  message: 'Do tego newslettera nie można się tutaj zapisać. Skontaktuj się z nadawcą.'
error:
  title: 'Coś poszło nie tak'
  message: 'Nie udało się połączyć z serwerem. Spróbuj ponownie.'
  retry: 'Spróbuj ponownie'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Přihlášení k newsletteru'
email:
  label: 'E-mailová adresa'
  required: 'Zadej svou e-mailovou adresu'
  invalid: 'Zadej platnou e-mailovou adresu'
name:
  label: 'Jméno (volitelné)'
consent:
  label: 'Souhlasím s tím, že mi {organization} bude zasílat newsletter „{newsletter}“ e-mailem. Kdykoli se mohu odhlásit pomocí odkazu v každém e-mailu.'
  required: 'Vyjádři souhlas se zasíláním newsletteru'
action:
  subscribe: 'Přihlásit k odběru'
sent:
  title: 'Zkontroluj svou schránku'
  message: 'Na adresu {email} jsme poslali potvrzovací odkaz. Odběr začne, jakmile na něj klikneš.'
unavailable:
  title: 'Přihlášení není dostupné'
  message: 'K tomuto newsletteru se zde nelze přihlásit. Obrať se na jeho odesílatele.'
error:
  title: 'Něco se pokazilo'
  message: 'Nepodařilo se spojit se serverem. Zkus to prosím znovu.'
  retry: 'Zkusit znovu'
</i18n>

<style scoped>
.signup-card {
  width: 100%;
  max-width: 480px;
}

.signup-description {
  white-space: pre-line;
}
</style>
