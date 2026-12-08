<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { usePrintPage, waitForStableLayout } from '@/composables/printPage';
import type { PrintFundTransferSlipPayload } from '@/components/event/finances/printFundTransferSlip';
import { cssString, pageRule, usePageStyle } from '@/utils/printMarginBoxes';

const i18n = useI18n();

const { payload: data, error } = usePrintPage<PrintFundTransferSlipPayload>({
  messagePrefix: 'PRINT_TRANSFER',
  prepare: () => waitForStableLayout(),
});

usePageStyle(
  computed<string>(() =>
    pageRule({
      'bottom-left': data.value
        ? cssString(`${data.value.label} · ${data.value.eventName}`)
        : '""',
    }),
  ),
);

function t(key: string): string {
  return data.value ? i18n.t(key, {}, { locale: data.value.locale }) : '';
}
</script>

<template>
  <q-page class="print-page">
    <div
      v-if="error"
      class="q-pa-md"
    >
      <q-banner
        rounded
        class="bg-negative text-white"
      >
        {{ error }}
      </q-banner>
    </div>

    <article
      v-else-if="data"
      class="print-sheet slip"
    >
      <header class="slip-header">
        <div>
          <h1 class="slip-title">
            {{ t(data.bank ? 'titleBank' : 'title') }}
          </h1>
          <div class="slip-event">{{ data.eventName }}</div>
        </div>
        <dl class="slip-meta">
          <dt>{{ t('number') }}</dt>
          <dd class="slip-meta-number">{{ data.label }}</dd>
          <dt>{{ t('date') }}</dt>
          <dd>{{ data.createdOn }}</dd>
          <template v-if="data.createdByName">
            <dt>{{ t('createdBy') }}</dt>
            <dd>{{ data.createdByName }}</dd>
          </template>
        </dl>
      </header>

      <section class="slip-transfer">
        <div class="slip-fund">
          <div class="slip-label">{{ t('from') }}</div>
          <div class="slip-fund-name">{{ data.fromFund }}</div>
        </div>
        <div
          class="slip-arrow"
          aria-hidden="true"
        >
          →
        </div>
        <div class="slip-fund">
          <div class="slip-label">{{ t('to') }}</div>
          <div class="slip-fund-name">{{ data.toFund }}</div>
        </div>
        <div class="slip-amount">
          <div class="slip-label">{{ t('amount') }}</div>
          <div class="slip-amount-value">{{ data.amount }}</div>
          <div class="slip-event">
            {{
              data.transferredOn
                ? `${t('transferredOn')} ${data.transferredOn}`
                : t('toTransfer')
            }}
          </div>
        </div>
      </section>

      <p
        v-if="data.note"
        class="slip-note"
      >
        {{ data.note }}
      </p>

      <!-- What goes into online banking; blank lines when not recorded. -->
      <section
        v-if="data.bank"
        class="slip-bank"
      >
        <div class="slip-label">{{ t('recipientAccount') }}</div>
        <dl class="slip-fields">
          <dt>{{ t('holder') }}</dt>
          <dd :class="{ 'slip-blank': !data.bank.recipient }">
            {{ data.bank.recipient?.holder }}
          </dd>
          <dt>{{ t('iban') }}</dt>
          <dd :class="{ 'slip-blank': !data.bank.recipient }">
            {{ data.bank.recipient?.iban }}
          </dd>
          <template v-if="!data.bank.recipient || data.bank.recipient.bic">
            <dt>{{ t('bic') }}</dt>
            <dd :class="{ 'slip-blank': !data.bank.recipient }">
              {{ data.bank.recipient?.bic }}
            </dd>
          </template>
          <dt>{{ t('reference') }}</dt>
          <dd>{{ data.bank.reference }}</dd>
        </dl>
      </section>

      <!-- Both sides confirm by hand: who handed the money over, who took it. -->
      <section
        v-else
        class="slip-signatures"
      >
        <div
          v-for="role in ['handedOver', 'received']"
          :key="role"
          class="slip-sign"
        >
          <div class="slip-label">{{ t(role) }}</div>
          <div class="slip-sign-row">
            <div class="slip-sign-field">
              <div class="slip-sign-line" />
              <div class="slip-sign-caption">{{ t('name') }}</div>
            </div>
            <div class="slip-sign-field">
              <div class="slip-sign-line" />
              <div class="slip-sign-caption">{{ t('date') }}</div>
            </div>
            <div class="slip-sign-field">
              <div class="slip-sign-line" />
              <div class="slip-sign-caption">{{ t('signature') }}</div>
            </div>
          </div>
        </div>
      </section>
    </article>
  </q-page>
</template>

<style scoped>
/* Paper is white: the light theme's tokens. */
.slip {
  --slip-text: var(--md3-on-surface--light);
  --slip-muted: var(--md3-on-surface-variant--light);
  --slip-line: var(--md3-outline-variant--light);

  display: flex;
  flex-direction: column;
  gap: 8mm;
  color: var(--slip-text);
  font-size: 10pt;
  line-height: 1.45;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}

.slip-label {
  font-size: 7.5pt;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--slip-muted);
}

.slip-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 10mm;
  padding-bottom: 5mm;
  border-bottom: 1px solid var(--slip-line);
}

.slip-title {
  margin: 0;
  font-size: 22pt;
  font-weight: 500;
  line-height: 1.15;
}

.slip-event {
  margin-top: 1mm;
  color: var(--slip-muted);
}

.slip-meta {
  display: grid;
  grid-template-columns: max-content max-content;
  gap: 1mm 5mm;
  margin: 0;
  font-size: 9pt;
}

.slip-meta dt {
  color: var(--slip-muted);
}

.slip-meta dd {
  margin: 0;
  text-align: right;
}

.slip-meta-number {
  font-size: 12pt;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.slip-transfer {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) 55mm;
  align-items: center;
  gap: 5mm;
  padding: 5mm 6mm;
  border: 1px solid var(--slip-line);
  border-radius: 3mm;
}

.slip-fund-name {
  margin-top: 1mm;
  font-size: 13pt;
  font-weight: 500;
}

.slip-arrow {
  font-size: 16pt;
  color: var(--slip-muted);
}

.slip-amount {
  text-align: right;
}

.slip-amount-value {
  font-size: 18pt;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.slip-note {
  margin: 0;
  white-space: pre-line;
}

.slip-bank {
  padding: 5mm 6mm;
  border: 1px solid var(--slip-line);
  border-radius: 3mm;
}

.slip-fields {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 1.5mm 5mm;
  align-items: baseline;
  margin: 3mm 0 0;
}

.slip-fields dt {
  color: var(--slip-muted);
  font-size: 8.5pt;
}

.slip-fields dd {
  margin: 0;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}

/* Room to write by hand. */
.slip-fields .slip-blank {
  min-height: 6mm;
  border-bottom: 1px solid var(--slip-muted);
}

.slip-signatures {
  display: flex;
  flex-direction: column;
  gap: 10mm;
  break-inside: avoid;
}

.slip-sign-row {
  display: grid;
  grid-template-columns: 3fr 2fr 3fr;
  gap: 8mm;
  margin-top: 2mm;
}

.slip-sign-line {
  height: 16mm;
  border-bottom: 1px solid var(--slip-muted);
}

.slip-sign-caption {
  margin-top: 1mm;
  font-size: 8pt;
  color: var(--slip-muted);
}
</style>

<i18n lang="yaml" locale="en">
titleBank: 'Bank transfer between funds'
toTransfer: 'To transfer'
recipientAccount: 'Receiving account'
holder: 'Account holder'
iban: 'IBAN'
bic: 'BIC'
reference: 'Reference'
title: 'Transfer between funds'
number: 'No.'
date: 'Date'
createdBy: 'Recorded by'
from: 'From'
to: 'To'
amount: 'Amount'
transferredOn: 'Transferred on'
handedOver: 'Handed over by'
received: 'Received by'
name: 'Name'
signature: 'Signature'
</i18n>

<i18n lang="yaml" locale="de">
titleBank: 'Überweisung zwischen Kassen'
toTransfer: 'Noch zu überweisen'
recipientAccount: 'Empfängerkonto'
holder: 'Kontoinhaber'
iban: 'IBAN'
bic: 'BIC'
reference: 'Verwendungszweck'
title: 'Umbuchung'
number: 'Nr.'
date: 'Datum'
createdBy: 'Erfasst von'
from: 'Von'
to: 'An'
amount: 'Betrag'
transferredOn: 'Umgebucht am'
handedOver: 'Übergeben von'
received: 'Erhalten von'
name: 'Name'
signature: 'Unterschrift'
</i18n>

<i18n lang="yaml" locale="fr">
titleBank: 'Virement bancaire entre caisses'
toTransfer: 'À virer'
recipientAccount: 'Compte destinataire'
holder: 'Titulaire du compte'
iban: 'IBAN'
bic: 'BIC'
reference: 'Référence'
title: 'Virement interne'
number: 'N°'
date: 'Date'
createdBy: 'Saisi par'
from: 'De'
to: 'Vers'
amount: 'Montant'
transferredOn: 'Viré le'
handedOver: 'Remis par'
received: 'Reçu par'
name: 'Nom'
signature: 'Signature'
</i18n>

<i18n lang="yaml" locale="pl">
titleBank: 'Przelew bankowy między kasami'
toTransfer: 'Do przelania'
recipientAccount: 'Konto odbiorcy'
holder: 'Właściciel konta'
iban: 'IBAN'
bic: 'BIC'
reference: 'Tytuł przelewu'
title: 'Przeniesienie między kasami'
number: 'Nr'
date: 'Data'
createdBy: 'Zapisał(a)'
from: 'Z'
to: 'Do'
amount: 'Kwota'
transferredOn: 'Data przeniesienia'
handedOver: 'Przekazał(a)'
received: 'Odebrał(a)'
name: 'Imię i nazwisko'
signature: 'Podpis'
</i18n>

<i18n lang="yaml" locale="cs">
titleBank: 'Bankovní převod mezi pokladnami'
toTransfer: 'K převodu'
recipientAccount: 'Účet příjemce'
holder: 'Majitel účtu'
iban: 'IBAN'
bic: 'BIC'
reference: 'Zpráva pro příjemce'
title: 'Převod mezi pokladnami'
number: 'Č.'
date: 'Datum'
createdBy: 'Zaznamenal(a)'
from: 'Z'
to: 'Do'
amount: 'Částka'
transferredOn: 'Převedeno dne'
handedOver: 'Předal(a)'
received: 'Převzal(a)'
name: 'Jméno'
signature: 'Podpis'
</i18n>
