<template>
  <q-page class="row justify-center items-start q-pa-md">
    <q-card
      flat
      bordered
      class="col-12 payment-card"
    >
      <q-card-section
        v-if="loading"
        class="text-center q-pa-xl"
      >
        <q-spinner
          color="primary"
          size="3em"
        />
      </q-card-section>

      <template v-else-if="page">
        <q-card-section class="q-pb-none">
          <h1 class="text-h5 text-weight-medium q-my-none">
            {{ to(page.eventName) }}
          </h1>
          <div
            v-if="page.name"
            class="text-body2 text-on-surface-variant"
          >
            {{ t('forName', { name: page.name }) }}
          </div>
        </q-card-section>

        <template v-if="page.status === 'OPEN'">
          <q-card-section data-test="payment-open">
            <div class="text-h4 text-weight-medium">{{ amount }}</div>
            <div class="text-body1">
              {{ t('due', { date: d(parseLocalDate(page.dueOn), 'date') }) }}
            </div>
            <div
              v-if="page.outstanding > page.amount"
              class="text-body2 text-on-surface-variant"
            >
              {{ t('part', { amount: money(page.outstanding) }) }}
            </div>
          </q-card-section>

          <q-card-section
            v-if="page.options.length === 0"
            class="text-body2 text-warning"
          >
            {{ t('noOptions') }}
          </q-card-section>

          <!-- One section per way to pay; a provider's checkout becomes one. -->
          <template
            v-for="option in page.options"
            :key="option.kind"
          >
            <q-separator />

            <q-card-section
              v-if="option.kind === 'bank_transfer'"
              data-test="payment-bank-transfer"
            >
              <h2 class="text-subtitle1 text-weight-medium q-my-none">
                {{ t('transfer') }}
              </h2>
              <template v-if="qrPayload(option)">
                <div class="text-body2 text-on-surface-variant">
                  {{ t('scan') }}
                </div>
                <!-- The standard asks for level M. -->
                <div class="row justify-center q-py-md">
                  <qr-code
                    :value="qrPayload(option) ?? ''"
                    :width="200"
                    :margin="2"
                    error-correction-level="M"
                    role="img"
                    :aria-label="t('qrLabel')"
                    class="rounded-md"
                    data-test="payment-qr"
                  />
                </div>
              </template>

              <q-list class="q-mx-sm-none">
                <q-item
                  v-for="row in transferRows(option)"
                  :key="row.label"
                  clickable
                  class="q-px-sm rounded-md"
                  :aria-label="t('copy', { field: row.label })"
                  @click="copy(row.copy)"
                >
                  <q-item-section>
                    <q-item-label caption>{{ row.label }}</q-item-label>
                    <q-item-label class="payment-value">
                      {{ row.value }}
                    </q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <q-icon
                      name="content_copy"
                      size="20px"
                    />
                  </q-item-section>
                </q-item>
              </q-list>
              <div class="text-caption text-on-surface-variant q-px-sm">
                {{ t('referenceHint') }}
              </div>
            </q-card-section>

            <q-card-section
              v-else-if="option.kind === 'cash'"
              data-test="payment-cash"
            >
              <h2 class="text-subtitle1 text-weight-medium q-my-none">
                {{ t('cash') }}
              </h2>
              <div class="text-body2 text-on-surface-variant">
                {{ t('cashHint', { amount }) }}
              </div>
            </q-card-section>
          </template>
        </template>

        <q-card-section
          v-else
          class="text-center q-py-lg"
          :data-test="`payment-${page.status.toLowerCase()}`"
        >
          <q-icon
            :name="
              page.status === 'SETTLED'
                ? 'check_circle_outline'
                : 'info_outline'
            "
            :color="page.status === 'SETTLED' ? 'positive' : 'primary'"
            size="4rem"
            class="q-mb-md"
          />
          <div class="text-h6 text-weight-medium q-mb-sm">
            {{
              page.status === 'SETTLED' ? t('settled.title') : t('closed.title')
            }}
          </div>
          <div class="text-body2 text-on-surface-variant">
            {{
              page.status === 'CLOSED'
                ? t('closed.message')
                : page.outstanding > 0
                  ? t('settled.rest', { amount: money(page.outstanding) })
                  : t('settled.message')
            }}
          </div>
        </q-card-section>

        <template v-if="page.contactEmails.length > 0">
          <q-separator />
          <q-card-section class="text-body2 text-on-surface-variant">
            {{ t('questions') }}
            <a
              v-for="email in page.contactEmails"
              :key="email"
              :href="`mailto:${email}`"
              class="text-primary q-mr-sm"
              >{{ email }}</a
            >
          </q-card-section>
        </template>
      </template>

      <q-card-section
        v-else
        class="text-center q-pa-xl"
        :data-test="invalid ? 'payment-invalid' : 'payment-error'"
      >
        <q-icon
          :name="invalid ? 'link_off' : 'cloud_off'"
          color="negative"
          size="4rem"
          class="q-mb-md"
        />
        <div class="text-h6 text-weight-medium q-mb-sm">
          {{ invalid ? t('invalid.title') : t('error.title') }}
        </div>
        <div class="text-body2 text-on-surface-variant">
          {{ invalid ? t('invalid.message') : t('error.message') }}
        </div>
        <m-btn
          v-if="!invalid"
          :label="t('error.retry')"
          icon="refresh"
          primary
          no-caps
          class="q-mt-lg"
          @click="load"
        />
      </q-card-section>
    </q-card>
  </q-page>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { copyToClipboard, useMeta, useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import type { PaymentOption, PaymentPage } from '@inscriva/common/entities';
import { epcQrPayload } from '@inscriva/common/domain/payment';
import {
  formatIban,
  formatMoney,
  fromMinorUnits,
} from '@inscriva/common/utils';
import QrCode from '@/components/common/QrCode.vue';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { isNotFoundError, useAPIService } from '@/services/APIService';
import { parseLocalDate } from '@/utils/date';

type BankTransfer = Extract<PaymentOption, { kind: 'bank_transfer' }>;

const quasar = useQuasar();
const { t, d, locale } = useI18n();
const { to } = useObjectTranslation();
const route = useRoute();
const api = useAPIService();

useMeta(() => ({ title: t('title') }));

const page = ref<PaymentPage>();
const loading = ref(true);
const invalid = ref(false);

async function load() {
  loading.value = true;
  try {
    page.value = await api.fetchPaymentPage(route.params.token as string);
  } catch (error) {
    // Any other failure may pass: offer a retry, not a dead end.
    invalid.value = isNotFoundError(error);
  } finally {
    loading.value = false;
  }
}

void load();

function money(minor: number): string {
  return page.value
    ? formatMoney(minor, page.value.currency, locale.value)
    : '';
}

const amount = computed(() => money(page.value?.amount ?? 0));

function qrPayload(option: BankTransfer): string | null {
  return page.value ? epcQrPayload(option, page.value) : null;
}

function transferRows(option: BankTransfer) {
  if (!page.value) {
    return [];
  }
  const { amount: open, currency, reference } = page.value;

  return [
    { label: t('holder'), value: option.holder, copy: option.holder },
    { label: 'IBAN', value: formatIban(option.iban), copy: option.iban },
    { label: 'BIC', value: option.bic, copy: option.bic },
    {
      label: t('amount'),
      value: amount.value,
      // As a bank's form takes it.
      copy: fromMinorUnits(open, currency).toLocaleString(locale.value, {
        useGrouping: false,
        minimumFractionDigits: 2,
      }),
    },
    { label: t('reference'), value: reference, copy: reference },
  ].filter((row) => row.value);
}

async function copy(text: string | null) {
  if (text) {
    await copyToClipboard(text);
    quasar.notify({ type: 'positive', message: t('copied') });
  }
}
</script>

<style scoped>
.payment-card {
  width: 100%;
  max-width: 480px;
}

.payment-value {
  overflow-wrap: anywhere;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Payment'
forName: 'Registration of {name}'
due: 'Please pay by {date}'
part: 'A deposit. {amount} is open in total.'
transfer: 'Bank transfer'
scan: 'Scan the code with your banking app, or copy the details.'
qrLabel: 'QR code for your banking app'
holder: 'Account holder'
amount: 'Amount'
reference: 'Reference'
referenceHint: 'Always quote the reference, so your payment can be matched.'
copy: 'Copy {field}'
copied: 'Copied'
cash: 'Cash'
cashHint: 'Bring {amount} in cash to the event.'
noOptions: 'Payment details are missing right now. Please contact the organizer.'
questions: 'Questions?'
settled:
  title: 'Nothing to pay right now'
  message: 'Everything we asked for has been paid. Thank you!'
  rest: '{amount} is still open; you will be asked for it later.'
closed:
  title: 'No payment needed'
  message: 'This registration is currently not accepted, so please don’t pay anything.'
invalid:
  title: 'Link not found'
  message: 'This payment link is invalid or no longer active. Use the link in the latest email, or contact the organizer.'
error:
  title: 'Something went wrong'
  message: 'We could not reach the server. Please try again.'
  retry: 'Try again'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Zahlung'
forName: 'Anmeldung von {name}'
due: 'Bitte zahle bis zum {date}'
part: 'Eine Anzahlung. Insgesamt sind {amount} offen.'
transfer: 'Überweisung'
scan: 'Scanne den Code mit deiner Banking-App oder kopiere die Angaben.'
qrLabel: 'QR-Code für deine Banking-App'
holder: 'Kontoinhaber'
amount: 'Betrag'
reference: 'Verwendungszweck'
referenceHint: 'Gib immer den Verwendungszweck an, damit deine Zahlung zugeordnet werden kann.'
copy: '{field} kopieren'
copied: 'Kopiert'
cash: 'Barzahlung'
cashHint: 'Bring {amount} in bar zur Veranstaltung mit.'
noOptions: 'Derzeit fehlen die Zahlungsangaben. Bitte wende dich an den Veranstalter.'
questions: 'Fragen?'
settled:
  title: 'Aktuell nichts zu zahlen'
  message: 'Alles, was angefordert wurde, ist bezahlt. Vielen Dank!'
  rest: '{amount} sind noch offen; du wirst später dazu aufgefordert.'
closed:
  title: 'Keine Zahlung nötig'
  message: 'Diese Anmeldung ist derzeit nicht angenommen. Bitte zahle nichts.'
invalid:
  title: 'Link nicht gefunden'
  message: 'Dieser Zahlungslink ist ungültig oder nicht mehr aktiv. Nutze den Link aus der neuesten E-Mail oder wende dich an den Veranstalter.'
error:
  title: 'Etwas ist schiefgelaufen'
  message: 'Der Server war nicht erreichbar. Bitte versuche es erneut.'
  retry: 'Erneut versuchen'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Paiement'
forName: 'Inscription de {name}'
due: 'À payer avant le {date}'
part: 'Un acompte. {amount} restent dus au total.'
transfer: 'Virement bancaire'
scan: 'Scanne le code avec ton application bancaire ou copie les informations.'
qrLabel: 'QR code pour ton application bancaire'
holder: 'Titulaire du compte'
amount: 'Montant'
reference: 'Référence'
referenceHint: 'Indique toujours la référence pour que ton paiement puisse être attribué.'
copy: 'Copier : {field}'
copied: 'Copié'
cash: 'Espèces'
cashHint: 'Apporte {amount} en espèces à l’événement.'
noOptions: 'Les informations de paiement manquent actuellement. Contacte l’organisateur.'
questions: 'Des questions ?'
settled:
  title: 'Rien à payer pour l’instant'
  message: 'Tout ce qui a été demandé est payé. Merci !'
  rest: '{amount} restent dus ; le paiement te sera demandé plus tard.'
closed:
  title: 'Aucun paiement nécessaire'
  message: 'Cette inscription n’est actuellement pas acceptée. Ne paie rien pour le moment.'
invalid:
  title: 'Lien introuvable'
  message: 'Ce lien de paiement est invalide ou n’est plus actif. Utilise le lien du dernier e-mail ou contacte l’organisateur.'
error:
  title: 'Une erreur est survenue'
  message: 'Impossible de joindre le serveur. Réessaie.'
  retry: 'Réessayer'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Płatność'
forName: 'Zgłoszenie: {name}'
due: 'Zapłać do {date}'
part: 'To zaliczka. Łącznie do zapłaty pozostaje {amount}.'
transfer: 'Przelew bankowy'
scan: 'Zeskanuj kod aplikacją bankową lub skopiuj dane.'
qrLabel: 'Kod QR dla aplikacji bankowej'
holder: 'Właściciel rachunku'
amount: 'Kwota'
reference: 'Tytuł przelewu'
referenceHint: 'Zawsze podawaj tytuł przelewu, aby można było przypisać płatność.'
copy: 'Kopiuj: {field}'
copied: 'Skopiowano'
cash: 'Gotówka'
cashHint: 'Przynieś {amount} w gotówce na wydarzenie.'
noOptions: 'Obecnie brakuje danych do płatności. Skontaktuj się z organizatorem.'
questions: 'Pytania?'
settled:
  title: 'Teraz nie ma nic do zapłaty'
  message: 'Wszystko, o co poproszono, zostało zapłacone. Dziękujemy!'
  rest: 'Do zapłaty pozostaje {amount}; poprosimy o to później.'
closed:
  title: 'Płatność nie jest potrzebna'
  message: 'To zgłoszenie nie jest obecnie zaakceptowane, więc nic nie płać.'
invalid:
  title: 'Nie znaleziono linku'
  message: 'Ten link do płatności jest nieprawidłowy lub już nieaktywny. Użyj linku z najnowszego e-maila lub skontaktuj się z organizatorem.'
error:
  title: 'Coś poszło nie tak'
  message: 'Nie udało się połączyć z serwerem. Spróbuj ponownie.'
  retry: 'Spróbuj ponownie'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Platba'
forName: 'Registrace: {name}'
due: 'Zaplať do {date}'
part: 'Jde o zálohu. Celkem zbývá uhradit {amount}.'
transfer: 'Bankovní převod'
scan: 'Naskenuj kód bankovní aplikací nebo údaje zkopíruj.'
qrLabel: 'QR kód pro bankovní aplikaci'
holder: 'Majitel účtu'
amount: 'Částka'
reference: 'Zpráva pro příjemce'
referenceHint: 'Vždy uveď zprávu pro příjemce, aby šlo platbu přiřadit.'
copy: 'Kopírovat: {field}'
copied: 'Zkopírováno'
cash: 'Hotovost'
cashHint: 'Přines {amount} v hotovosti na akci.'
noOptions: 'Platební údaje nyní chybí. Obrať se na pořadatele.'
questions: 'Dotazy?'
settled:
  title: 'Teď není co platit'
  message: 'Vše vyžádané je zaplaceno. Děkujeme!'
  rest: 'Zbývá uhradit {amount}; vyzveme tě k tomu později.'
closed:
  title: 'Platba není potřeba'
  message: 'Tato registrace teď není přijatá, proto prosím nic neplať.'
invalid:
  title: 'Odkaz nenalezen'
  message: 'Tento platební odkaz je neplatný nebo už není aktivní. Použij odkaz z posledního e-mailu nebo se obrať na pořadatele.'
error:
  title: 'Něco se pokazilo'
  message: 'Nepodařilo se spojit se serverem. Zkus to prosím znovu.'
  retry: 'Zkusit znovu'
</i18n>
