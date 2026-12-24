<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="subtitle"
      icon="request_quote"
      @submit="submit"
      @cancel="onDialogCancel"
    >
      <div class="column no-wrap q-gutter-y-md">
        <div
          v-if="payable.length < fees.length"
          class="text-body2 text-warning"
          data-test="request-no-options"
        >
          {{ t('noOptions', { n: fees.length - payable.length }) }}
          <m-btn
            :label="t('openSettings')"
            :to="{ name: 'management.event.settings.payments' }"
            icon="settings"
            text
            primary
            no-caps
            @click="onDialogCancel"
          />
        </div>

        <event-date-input
          v-model="dueOn"
          :label="t('dueOn')"
          :hint="t('dueOnHint')"
          :min="today"
          data-test="request-due-on"
        />

        <q-checkbox
          v-model="asDeposit"
          :label="t('deposit')"
          color="primary"
          dense
          data-test="request-deposit"
        />

        <template v-if="asDeposit">
          <q-btn-toggle
            v-if="depositKinds.length > 1"
            v-model="depositKind"
            :options="depositKinds"
            spread
            no-caps
            rounded
            unelevated
            toggle-color="primary"
            toggle-text-color="on-primary"
            color="surface-container-high"
            text-color="on-surface"
            data-test="request-deposit-kind"
          />
          <amount-input
            v-if="depositKind === 'amount'"
            v-model="depositAmount"
            :currency="currency"
            :label="t('depositAmount')"
            data-test="request-deposit-amount"
          />
          <q-input
            v-else
            v-model.number="depositPercent"
            :label="t('depositPercent')"
            type="number"
            min="1"
            max="99"
            suffix="%"
            outlined
            rounded
            data-test="request-deposit-percent"
          />
          <div class="text-caption text-on-surface-variant q-px-sm">
            {{ t('depositHint') }}
          </div>
          <div
            v-if="asked.length < payable.length"
            class="text-caption text-on-surface-variant q-px-sm"
            data-test="request-left-out"
          >
            {{ t('leftOut', { n: payable.length - asked.length }) }}
          </div>
        </template>

        <div class="text-caption text-on-surface-variant q-px-sm">
          {{ t('mailHint') }}
        </div>
      </div>

      <template #actions>
        <m-btn
          :label="t('finance.action.cancel')"
          text
          rounded
          color="primary"
          @click="onDialogCancel"
        />
        <m-btn
          :label="t('submit', asked.length)"
          :loading="saving"
          :disable="!valid"
          rounded
          color="primary"
          type="submit"
          data-test="request-submit"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useDialogPluginComponent, useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import type {
  PaymentDeposit,
  PaymentRequestSkipReason,
  RegistrationFee,
} from '@inscriva/common/entities';
import { dueDateFor } from '@inscriva/common/domain/payment';
import { currentDateInTimeZone } from '@inscriva/common/utils';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import AmountInput from '@/components/event/finances/AmountInput.vue';
import EventDateInput from '@/components/event/EventDateInput.vue';
import { useFeeRequest } from '@/composables/feeRequest';
import { useFeeStore } from '@/stores/fee-store';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { feeName } from '@/utils/registrationFee';

const { fees, bulk = false } = defineProps<{
  /** One registration, or every one a bulk request asks. */
  fees: RegistrationFee[];
  /** Whether they were picked as a list, not one by one. */
  bulk?: boolean;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

const { t } = useI18n();
const quasar = useQuasar();
const feeStore = useFeeStore();
const feeRequest = useFeeRequest();
const eventStore = useEventDetailsStore();
void feeStore.fetchCollection();

const asDeposit = ref(false);
// Without a way to pay no mail goes out.
const payable = computed(() =>
  fees.filter((fee) => !feeRequest.lacksOptions(fee)),
);
// Deposits add up: in bulk only for those never asked, as the server does it.
const asked = computed(() =>
  bulk && asDeposit.value
    ? payable.value.filter(({ requests }) => requests.length === 0)
    : payable.value,
);

const today = computed(() =>
  currentDateInTimeZone(eventStore.data?.timezone ?? 'UTC'),
);
const currency = computed(() => asked.value[0]?.balance.currency ?? 'EUR');
const subtitle = computed(() => {
  const [first] = asked.value;
  return asked.value.length === 1 && first
    ? `${feeName(first)} · ${first.reference}`
    : t('count', asked.value.length);
});

// Prefilled from the event's settings once they are in; a date picked stays.
const pickedDueOn = ref<string | null>(null);
const suggestedDueOn = computed(() => {
  const settings = feeStore.collection?.settings;
  const startsOn = eventStore.data?.startAt.slice(0, 10);
  return settings && startsOn
    ? dueDateFor(settings, today.value, startsOn)
    : null;
});
const dueOn = computed<string | null | undefined>({
  get: () => pickedDueOn.value ?? suggestedDueOn.value,
  set: (value) => {
    pickedDueOn.value = value ?? null;
  },
});

const depositKind = ref<'amount' | 'percent'>(
  fees.length > 1 ? 'percent' : 'amount',
);
const depositAmount = ref<number | null>(null);
const depositPercent = ref<number | null>(30);
watch(asDeposit, (on) => {
  if (on && depositAmount.value === null && fees.length === 1) {
    depositAmount.value = Math.round((fees[0]?.balance.outstanding ?? 0) / 2);
  }
});

// One amount means something else in each currency: then only a share.
const depositKinds = computed(() => [
  ...(asked.value.some((fee) => fee.balance.currency !== currency.value)
    ? []
    : [{ value: 'amount', label: t('kind.amount') }]),
  { value: 'percent', label: t('kind.percent') },
]);

const deposit = computed<PaymentDeposit | undefined | null>(() => {
  if (!asDeposit.value) {
    return undefined;
  }
  if (depositKind.value === 'amount') {
    return depositAmount.value ? { amount: depositAmount.value } : null;
  }
  const percent = depositPercent.value;
  return percent && percent >= 1 && percent <= 99
    ? { percent: Math.round(percent) }
    : null;
});

const valid = computed(
  () => !!dueOn.value && deposit.value !== null && asked.value.length > 0,
);
const saving = ref(false);

async function submit() {
  if (!valid.value || !dueOn.value || deposit.value === null) {
    return;
  }
  saving.value = true;
  try {
    const result = await feeStore.requestPayment({
      registrationIds: asked.value.map(({ id }) => id),
      dueOn: dueOn.value,
      ...(deposit.value ? { deposit: deposit.value } : {}),
    });
    report(result.requested.length, result.skipped);
    onDialogOK(result);
  } catch {
    // Reported by the store.
  } finally {
    saving.value = false;
  }
}

/** How many were asked, and why the others weren't. */
function report(
  requested: number,
  skipped: { reason: PaymentRequestSkipReason }[],
) {
  const reasons = new Map<PaymentRequestSkipReason, number>();
  for (const { reason } of skipped) {
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  }
  quasar.notify({
    type: skipped.length > 0 ? 'warning' : 'positive',
    message: t('result.requested', requested),
    caption: [...reasons]
      .map(([reason, count]) => t(`result.skipped.${reason}`, count))
      .join(' · '),
  });
}
</script>

<i18n lang="yaml" locale="en">
title: 'Request payment'
count: '{n} registration | {n} registrations'
dueOn: 'Due on'
dueOnHint: 'Filled in from Settings → Payments.'
noOptions: 'Left out, because their group has no payment details: {n}.'
openSettings: 'Payment settings'
deposit: 'Ask for a deposit'
kind:
  amount: 'Fixed amount'
  percent: 'Share of the fee'
depositAmount: 'Deposit'
depositPercent: 'Share of the fee'
depositHint: 'Never more than is still open. Ask for the rest later with another request.'
leftOut: 'Left out, because they were asked to pay before: {n}. Ask them one by one.'
mailHint: 'Each registration gets the “Payment requested” email with how to pay.'
submit: 'Send request | Send {n} requests'
result:
  requested: 'No request sent | Request sent | {n} requests sent'
  skipped:
    NOT_ACCEPTED: '{n} not accepted'
    NOTHING_OPEN: 'nothing open for {n}'
    NO_PAYMENT_OPTIONS: '{n} without payment details'
    NO_TEMPLATE: '{n} without an active email template'
    NO_EMAIL: '{n} without an email address'
    ALREADY_ASKED: '{n} already asked'
    FAILED: '{n} failed, please try again'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Zahlung anfordern'
count: '{n} Anmeldung | {n} Anmeldungen'
dueOn: 'Fällig am'
dueOnHint: 'Aus Einstellungen → Zahlungen vorausgefüllt.'
noOptions: 'Nicht dabei, da für die Gruppe keine Zahlungsangaben hinterlegt sind: {n}.'
openSettings: 'Zahlungseinstellungen'
deposit: 'Anzahlung anfordern'
kind:
  amount: 'Fester Betrag'
  percent: 'Anteil am Beitrag'
depositAmount: 'Anzahlung'
depositPercent: 'Anteil am Beitrag'
depositHint: 'Nie mehr als noch offen ist. Den Rest forderst du später mit einer weiteren Aufforderung an.'
leftOut: 'Nicht dabei, da schon einmal angefordert: {n}. Fordere hier einzeln an.'
mailHint: 'Jede Anmeldung erhält die E-Mail „Zahlung angefordert“ mit den Zahlungsangaben.'
submit: 'Aufforderung senden | {n} Aufforderungen senden'
result:
  requested: 'Keine Aufforderung gesendet | Aufforderung gesendet | {n} Aufforderungen gesendet'
  skipped:
    NOT_ACCEPTED: '{n} nicht angenommen'
    NOTHING_OPEN: 'bei {n} nichts offen'
    NO_PAYMENT_OPTIONS: '{n} ohne Zahlungsangaben'
    NO_TEMPLATE: '{n} ohne aktive E-Mail-Vorlage'
    NO_EMAIL: '{n} ohne E-Mail-Adresse'
    ALREADY_ASKED: '{n} bereits angefordert'
    FAILED: '{n} fehlgeschlagen, bitte erneut versuchen'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Demander le paiement'
count: '{n} inscription | {n} inscriptions'
dueOn: 'Échéance'
dueOnHint: 'Prérempli d’après Paramètres → Paiements.'
noOptions: 'Non inclus, car leur groupe n’a pas de coordonnées de paiement : {n}.'
openSettings: 'Paramètres de paiement'
deposit: 'Demander un acompte'
kind:
  amount: 'Montant fixe'
  percent: 'Part des frais'
depositAmount: 'Acompte'
depositPercent: 'Part des frais'
depositHint: 'Jamais plus que ce qui reste dû. Demandez le solde plus tard avec une autre demande.'
leftOut: 'Non inclus, car déjà sollicités : {n}. Faites la demande un par un.'
mailHint: 'Chaque inscription reçoit l’e-mail « Paiement demandé » avec les modalités de paiement.'
submit: 'Envoyer la demande | Envoyer {n} demandes'
result:
  requested: 'Aucune demande envoyée | Demande envoyée | {n} demandes envoyées'
  skipped:
    NOT_ACCEPTED: '{n} non acceptée(s)'
    NOTHING_OPEN: 'rien de dû pour {n}'
    NO_PAYMENT_OPTIONS: '{n} sans coordonnées de paiement'
    NO_TEMPLATE: '{n} sans modèle d’e-mail actif'
    NO_EMAIL: '{n} sans adresse e-mail'
    ALREADY_ASKED: '{n} déjà sollicitée(s)'
    FAILED: '{n} en échec, veuillez réessayer'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Poproś o płatność'
count: 'Zgłoszenia: {n}'
dueOn: 'Termin płatności'
dueOnHint: 'Uzupełnione na podstawie Ustawienia → Płatności.'
noOptions: 'Pominięte, bo ich grupa nie ma danych do płatności: {n}.'
openSettings: 'Ustawienia płatności'
deposit: 'Poproś o zaliczkę'
kind:
  amount: 'Stała kwota'
  percent: 'Część opłaty'
depositAmount: 'Zaliczka'
depositPercent: 'Część opłaty'
depositHint: 'Nigdy więcej niż pozostało do zapłaty. O resztę poproś później kolejną prośbą.'
leftOut: 'Pominięte, bo już poproszono o płatność: {n}. Poproś je pojedynczo.'
mailHint: 'Każde zgłoszenie otrzyma e-mail „Prośba o płatność” z danymi do płatności.'
submit: 'Wyślij prośbę | Wyślij prośby ({n})'
result:
  requested: 'Nie wysłano prośby | Wysłano prośbę | Wysłane prośby: {n}'
  skipped:
    NOT_ACCEPTED: 'niezaakceptowane: {n}'
    NOTHING_OPEN: 'nic do zapłaty: {n}'
    NO_PAYMENT_OPTIONS: 'bez danych do płatności: {n}'
    NO_TEMPLATE: 'bez aktywnego szablonu e-mail: {n}'
    NO_EMAIL: 'bez adresu e-mail: {n}'
    ALREADY_ASKED: 'już poproszone: {n}'
    FAILED: 'nieudane, spróbuj ponownie: {n}'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Vyžádat platbu'
count: 'Registrace: {n}'
dueOn: 'Splatnost'
dueOnHint: 'Předvyplněno podle Nastavení → Platby.'
noOptions: 'Vynechané, protože jejich skupina nemá platební údaje: {n}.'
openSettings: 'Nastavení plateb'
deposit: 'Vyžádat zálohu'
kind:
  amount: 'Pevná částka'
  percent: 'Podíl z poplatku'
depositAmount: 'Záloha'
depositPercent: 'Podíl z poplatku'
depositHint: 'Nikdy víc, než zbývá zaplatit. O doplatek požádejte později další výzvou.'
leftOut: 'Vynechané, protože už byly vyzvány k platbě: {n}. Vyzvi je jednotlivě.'
mailHint: 'Každá registrace dostane e-mail „Platba vyžádána“ s platebními údaji.'
submit: 'Odeslat výzvu | Odeslat výzvy ({n})'
result:
  requested: 'Žádná výzva neodeslána | Výzva odeslána | Odesláno výzev: {n}'
  skipped:
    NOT_ACCEPTED: 'nepřijato: {n}'
    NOTHING_OPEN: 'nic k úhradě: {n}'
    NO_PAYMENT_OPTIONS: 'bez platebních údajů: {n}'
    NO_TEMPLATE: 'bez aktivní e-mailové šablony: {n}'
    NO_EMAIL: 'bez e-mailové adresy: {n}'
    ALREADY_ASKED: 'už vyzvané: {n}'
    FAILED: 'nezdařilo se, zkuste to znovu: {n}'
</i18n>
