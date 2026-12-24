<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('finance.fee.request.settings')"
      icon="request_quote"
      @submit="submit"
      @cancel="onDialogCancel"
    >
      <div
        v-if="!form"
        class="column q-gutter-y-md"
      >
        <q-skeleton
          v-for="n in 4"
          :key="n"
          height="48px"
          class="rounded-md"
        />
      </div>

      <div
        v-else
        class="column no-wrap q-gutter-y-md"
      >
        <!-- What each group's mail would say: no details, no mail. -->
        <div class="column q-gutter-y-xs">
          <div class="text-overline text-on-surface-variant q-px-sm">
            {{ t('howToPay') }}
          </div>
          <q-list class="groups rounded-lg">
            <q-item
              v-for="entry in collection?.groups ?? []"
              :key="entry.group ?? 'none'"
              :data-test="`collection-group-${entry.group ?? 'none'}`"
            >
              <q-item-section avatar>
                <q-icon
                  :name="entry.options.length > 0 ? 'check_circle' : 'warning'"
                  :color="entry.options.length > 0 ? 'positive' : 'warning'"
                />
              </q-item-section>
              <q-item-section>
                <q-item-label v-if="showGroups && entry.group">
                  {{ groupLabel(entry.group) }}
                </q-item-label>
                <q-item-label :caption="showGroups">
                  {{ describeOptions(entry) }}
                </q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </div>

        <q-toggle
          v-model="form.autoRequests"
          :label="t('autoRequests')"
          color="primary"
          data-test="collection-auto-requests"
        />
        <div class="text-caption text-on-surface-variant q-px-sm hint">
          {{ t('autoRequestsHint') }}
        </div>
        <div
          v-if="form.autoRequests && missingTemplate('payment_requested')"
          class="text-caption text-warning q-px-sm"
        >
          {{ t('noTemplate') }}
        </div>

        <div class="text-overline text-on-surface-variant q-px-sm">
          {{ t('due') }}
        </div>
        <q-select
          v-model="form.dueRule"
          :options="dueRules"
          :label="t('dueRuleLabel')"
          emit-value
          map-options
          outlined
          rounded
          data-test="collection-due-rule"
        />
        <event-date-input
          v-if="form.dueRule === 'FIXED_DATE'"
          v-model="form.dueDate"
          :label="t('dueDate')"
          data-test="collection-due-date"
        />
        <q-input
          v-else
          v-model.number="form.dueDays"
          :label="
            form.dueRule === 'AFTER_REQUEST'
              ? t('daysAfterRequest')
              : t('daysBeforeStart')
          "
          type="number"
          min="0"
          max="365"
          outlined
          rounded
          data-test="collection-due-days"
        />
        <q-input
          v-model.number="form.minDueDays"
          :label="t('minDueDays')"
          :hint="t('minDueDaysHint')"
          type="number"
          min="0"
          max="365"
          outlined
          rounded
          data-test="collection-min-due-days"
        />

        <q-toggle
          v-model="form.autoReminders"
          :label="t('autoReminders')"
          color="primary"
          data-test="collection-auto-reminders"
        />
        <template v-if="form.autoReminders">
          <div
            v-if="missingTemplate('payment_reminder')"
            class="text-caption text-warning q-px-sm"
          >
            {{ t('noTemplate') }}
          </div>
          <div class="row q-col-gutter-sm">
            <q-input
              v-model.number="form.reminderAfterDays"
              :label="t('reminderAfterDays')"
              type="number"
              min="0"
              max="365"
              outlined
              rounded
              class="col-12 col-sm-4"
            />
            <q-input
              v-model.number="form.reminderIntervalDays"
              :label="t('reminderIntervalDays')"
              type="number"
              min="1"
              max="365"
              outlined
              rounded
              class="col-12 col-sm-4"
            />
            <q-input
              v-model.number="form.maxReminders"
              :label="t('maxReminders')"
              type="number"
              min="1"
              max="10"
              outlined
              rounded
              class="col-12 col-sm-4"
            />
          </div>
          <div class="text-caption text-on-surface-variant q-px-sm">
            {{ t('autoRemindersHint') }}
          </div>
        </template>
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
          :label="t('finance.fee.request.save')"
          :loading="saving"
          :disable="!valid || !canEdit"
          rounded
          color="primary"
          type="submit"
          data-test="collection-submit"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import {
  PAYMENT_DUE_RULES,
  type MessageTemplate,
  type PaymentCollectionGroup,
  type PaymentCollectionSettings,
  type PaymentCollectionUpdateData,
} from '@inscriva/common/entities';
import { formatIban } from '@inscriva/common/utils';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import EventDateInput from '@/components/event/EventDateInput.vue';
import { useFeeStore } from '@/stores/fee-store';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useMessageTemplateService } from '@/services/MessageTemplateService';
import { usePermissions } from '@/composables/permissions';
import { useGroupLabel } from '@/composables/groupLabel';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { useRouteKey } from '@/composables/routeKey';
import { hasTemplateForTrigger } from '@/utils/messageTemplates';

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

const { t } = useI18n();
const { can } = usePermissions();
const { to } = useObjectTranslation();
const groupLabel = useGroupLabel();
const feeStore = useFeeStore();
const eventStore = useEventDetailsStore();
const messageTemplateService = useMessageTemplateService();
const eventKey = useRouteKey('eventId');

void feeStore.fetchCollection();

const collection = computed(() => feeStore.collection);
const canEdit = computed(() => can('event.payments.request'));
const showGroups = computed(() => (eventStore.data?.countries.length ?? 0) > 1);

// A copy to edit, taken once the settings are in, and what it started from.
const form = ref<PaymentCollectionSettings | null>(null);
let initial: PaymentCollectionSettings | null = null;
watch(
  () => collection.value?.settings,
  (settings) => {
    if (settings && !form.value) {
      form.value = { ...settings };
      initial = { ...settings };
    }
  },
  { immediate: true },
);

// The treasurer can't read templates: unknown counts as there.
const templates = ref<MessageTemplate[] | null>(null);
const eventId = eventKey();
if (eventId && can('event.message_templates.view')) {
  void messageTemplateService
    .fetchMessageTemplates(eventId)
    .then((list) => (templates.value = list))
    .catch(() => undefined);
}

function missingTemplate(trigger: string): boolean {
  const groups = collection.value?.groups.map(({ group }) => group) ?? [null];
  return groups.some(
    (group) => !hasTemplateForTrigger(templates.value, trigger, group),
  );
}

const dueRules = computed(() =>
  PAYMENT_DUE_RULES.map((value) => ({ value, label: t(`dueRule.${value}`) })),
);

function describeOptions(entry: PaymentCollectionGroup): string {
  if (entry.options.length === 0) {
    return t('noDetails', { fund: to(entry.fundName) });
  }
  return entry.options
    .map((option) =>
      option.kind === 'cash'
        ? t('cash')
        : t('transfer', {
            iban: formatIban(option.iban),
            holder: option.holder ?? to(entry.fundName),
          }),
    )
    .join(' · ');
}

const valid = computed(
  () =>
    form.value !== null &&
    (form.value.dueRule !== 'FIXED_DATE' || !!form.value.dueDate),
);
const saving = ref(false);

/** Only what was changed: another manager may have changed the rest. */
function changes(): PaymentCollectionUpdateData {
  const before = initial;
  return Object.fromEntries(
    Object.entries(form.value ?? {}).filter(
      ([key, value]) =>
        value !== before?.[key as keyof PaymentCollectionSettings],
    ),
  );
}

async function submit() {
  if (!valid.value) {
    return;
  }
  saving.value = true;
  try {
    onDialogOK(await feeStore.updateCollection(changes()));
  } catch {
    // Reported by the store.
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.groups {
  overflow: hidden;
  border: 1px solid var(--md3-outline-variant);
}
</style>

<i18n lang="yaml" locale="en">
howToPay: 'How to pay'
transfer: 'Bank transfer to {iban} ({holder})'
cash: 'Cash at the event'
noDetails: 'No bank details: add them to “{fund}”. Until then this group is not asked to pay.'
autoRequests: 'Request payment on acceptance'
autoRequestsHint: 'Off: you ask for payment yourself in the fees view, one by one or all at once.'
noTemplate: 'The email template is missing or paused for some groups: they get no email.'
due: 'Due date'
dueRuleLabel: 'Payment is due'
dueRule:
  AFTER_REQUEST: 'Some days after the request'
  FIXED_DATE: 'On a fixed date'
  BEFORE_START: 'Some days before the event'
dueDate: 'Due on'
daysAfterRequest: 'Days after the request'
daysBeforeStart: 'Days before the event'
minDueDays: 'At least this many days to pay'
minDueDaysHint: 'For late registrations, so the due date is never past or only days away.'
autoReminders: 'Remind overdue payments'
reminderAfterDays: 'Days after due date'
reminderIntervalDays: 'Then every … days'
maxReminders: 'At most'
autoRemindersHint: 'Sent between 9:00 and 20:00, until paid. Payments already overdue are reminded counting from today.'
</i18n>

<i18n lang="yaml" locale="de">
howToPay: 'So wird bezahlt'
transfer: 'Überweisung auf {iban} ({holder})'
cash: 'Bar bei der Veranstaltung'
noDetails: 'Keine Bankverbindung: Trage sie bei „{fund}“ ein. Bis dahin wird diese Gruppe nicht zur Zahlung aufgefordert.'
autoRequests: 'Zahlung bei Annahme anfordern'
autoRequestsHint: 'Aus: Du forderst Zahlungen selbst in der Beitragsübersicht an, einzeln oder alle auf einmal.'
noTemplate: 'Die E-Mail-Vorlage fehlt oder ist für manche Gruppen pausiert: Sie erhalten keine E-Mail.'
due: 'Fälligkeit'
dueRuleLabel: 'Zahlung ist fällig'
dueRule:
  AFTER_REQUEST: 'Einige Tage nach der Aufforderung'
  FIXED_DATE: 'An einem festen Datum'
  BEFORE_START: 'Einige Tage vor der Veranstaltung'
dueDate: 'Fällig am'
daysAfterRequest: 'Tage nach der Aufforderung'
daysBeforeStart: 'Tage vor der Veranstaltung'
minDueDays: 'Mindestens so viele Tage zum Bezahlen'
minDueDaysHint: 'Für späte Anmeldungen, damit die Fälligkeit nie vorbei oder nur wenige Tage entfernt ist.'
autoReminders: 'An überfällige Zahlungen erinnern'
reminderAfterDays: 'Tage nach Fälligkeit'
reminderIntervalDays: 'Dann alle … Tage'
maxReminders: 'Höchstens'
autoRemindersHint: 'Versand zwischen 9:00 und 20:00 Uhr, bis bezahlt ist. Bereits überfällige Zahlungen werden ab heute gerechnet erinnert.'
</i18n>

<i18n lang="yaml" locale="fr">
howToPay: 'Comment payer'
transfer: 'Virement sur {iban} ({holder})'
cash: 'En espèces sur place'
noDetails: 'Aucune coordonnée bancaire : ajoutez-les à « {fund} ». D’ici là, ce groupe ne reçoit aucune demande de paiement.'
autoRequests: 'Demander le paiement à l’acceptation'
autoRequestsHint: 'Désactivé : vous demandez le paiement vous-même dans la vue des frais, un par un ou tous à la fois.'
noTemplate: 'Le modèle d’e-mail manque ou est en pause pour certains groupes : ils ne reçoivent pas d’e-mail.'
due: 'Échéance'
dueRuleLabel: 'Le paiement est dû'
dueRule:
  AFTER_REQUEST: 'Quelques jours après la demande'
  FIXED_DATE: 'À une date fixe'
  BEFORE_START: 'Quelques jours avant l’événement'
dueDate: 'Échéance'
daysAfterRequest: 'Jours après la demande'
daysBeforeStart: 'Jours avant l’événement'
minDueDays: 'Au moins ce nombre de jours pour payer'
minDueDaysHint: 'Pour les inscriptions tardives : l’échéance n’est jamais passée ni à quelques jours seulement.'
autoReminders: 'Rappeler les paiements en retard'
reminderAfterDays: 'Jours après l’échéance'
reminderIntervalDays: 'Puis tous les … jours'
maxReminders: 'Au maximum'
autoRemindersHint: 'Envoyés entre 9 h et 20 h, jusqu’au paiement. Les paiements déjà en retard sont rappelés en comptant à partir d’aujourd’hui.'
</i18n>

<i18n lang="yaml" locale="pl">
howToPay: 'Sposób płatności'
transfer: 'Przelew na {iban} ({holder})'
cash: 'Gotówką na miejscu'
noDetails: 'Brak danych bankowych: dodaj je w „{fund}”. Do tego czasu ta grupa nie otrzyma prośby o płatność.'
autoRequests: 'Proś o płatność po akceptacji'
autoRequestsHint: 'Wyłączone: o płatność prosisz sam w widoku opłat, pojedynczo lub wszystkich naraz.'
noTemplate: 'Szablonu e-mail brakuje lub jest wstrzymany dla niektórych grup: nie otrzymają e-maila.'
due: 'Termin płatności'
dueRuleLabel: 'Płatność jest wymagalna'
dueRule:
  AFTER_REQUEST: 'Kilka dni po prośbie'
  FIXED_DATE: 'W ustalonym dniu'
  BEFORE_START: 'Kilka dni przed wydarzeniem'
dueDate: 'Termin'
daysAfterRequest: 'Dni po prośbie'
daysBeforeStart: 'Dni przed wydarzeniem'
minDueDays: 'Co najmniej tyle dni na zapłatę'
minDueDaysHint: 'Dla późnych zgłoszeń, aby termin nigdy nie minął ani nie był za kilka dni.'
autoReminders: 'Przypominaj o zaległych płatnościach'
reminderAfterDays: 'Dni po terminie'
reminderIntervalDays: 'Potem co … dni'
maxReminders: 'Najwyżej'
autoRemindersHint: 'Wysyłane między 9:00 a 20:00, do zapłaty. Już zaległe płatności są przypominane, licząc od dziś.'
</i18n>

<i18n lang="yaml" locale="cs">
howToPay: 'Jak platit'
transfer: 'Převodem na {iban} ({holder})'
cash: 'V hotovosti na místě'
noDetails: 'Chybí bankovní spojení: doplňte ho u „{fund}“. Do té doby tato skupina výzvu k platbě nedostane.'
autoRequests: 'Vyžádat platbu při přijetí'
autoRequestsHint: 'Vypnuto: o platbu žádáte sami v přehledu poplatků, jednotlivě nebo všechny najednou.'
noTemplate: 'E-mailová šablona u některých skupin chybí nebo je pozastavená: e-mail nedostanou.'
due: 'Splatnost'
dueRuleLabel: 'Platba je splatná'
dueRule:
  AFTER_REQUEST: 'Několik dní po výzvě'
  FIXED_DATE: 'K pevnému datu'
  BEFORE_START: 'Několik dní před akcí'
dueDate: 'Splatné'
daysAfterRequest: 'Dní po výzvě'
daysBeforeStart: 'Dní před akcí'
minDueDays: 'Nejméně tolik dní na zaplacení'
minDueDaysHint: 'Pro pozdní registrace, aby splatnost nikdy nebyla v minulosti ani jen pár dní daleko.'
autoReminders: 'Upomínat platby po splatnosti'
reminderAfterDays: 'Dní po splatnosti'
reminderIntervalDays: 'Pak každých … dní'
maxReminders: 'Nejvýše'
autoRemindersHint: 'Odesílá se mezi 9:00 a 20:00, dokud není zaplaceno. Platby už po splatnosti se upomínají počítáno od dneška.'
</i18n>
