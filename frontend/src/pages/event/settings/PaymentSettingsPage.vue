<template>
  <page-state-handler
    padding
    :prevent-leave="modified"
    :error
    :loading
    class="payment-settings-page row justify-center"
  >
    <q-form
      v-if="form"
      greedy
      class="payment-settings col-12 col-md-11 col-lg-10 column no-wrap q-gutter-y-md"
      @submit="submit"
      @reset="reset"
    >
      <page-header
        :title="t('title')"
        :subtitle="t('subtitle')"
      />

      <div
        v-if="unverified"
        class="text-body2 text-warning q-px-sm"
        data-test="payment-unverified"
      >
        {{ t('finance.fee.request.unverified') }}
      </div>

      <!-- What each group's mail would say: no details, no mail. -->
      <settings-section
        icon="account_balance"
        :title="t('howToPay')"
        :summary="t('howToPayHint')"
      >
        <div class="column no-wrap fields">
          <div>
            <div
              class="field-grid"
              role="group"
              :aria-label="t('howToPay')"
              data-test="payment-methods"
            >
              <q-item
                v-for="method in methodOptions"
                :key="method.value"
                v-ripple
                tag="label"
                class="method rounded-lg"
                :class="{
                  'method--selected': methods.includes(method.value),
                }"
              >
                <q-item-section avatar>
                  <q-icon :name="method.icon" />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="text-weight-medium">
                    {{ method.label }}
                  </q-item-label>
                  <q-item-label caption>{{ method.hint }}</q-item-label>
                </q-item-section>
                <q-item-section side>
                  <q-checkbox
                    v-model="methods"
                    :val="method.value"
                    :aria-label="method.label"
                    color="primary"
                    :data-test="`payment-method-${method.value}`"
                  />
                </q-item-section>
              </q-item>
            </div>
            <div
              v-if="form.methods.length === 0"
              class="text-caption text-negative q-px-sm"
            >
              {{ t('methodMissing') }}
            </div>
          </div>

          <q-input
            v-if="form.methods.includes('bank_transfer')"
            :model-value="form.referenceText ?? ''"
            :label="t('referenceText')"
            :placeholder="eventName"
            stack-label
            :hint="t('referenceHint', { example: referenceExample })"
            :maxlength="MAX_REFERENCE_TEXT"
            outlined
            rounded
            data-test="payment-reference-text"
            @update:model-value="form.referenceText = String($event) || null"
          />

          <!-- What each group's mail would say, as chosen above. -->
          <q-list>
            <q-item
              v-for="entry in groups"
              :key="entry.group ?? 'none'"
              class="q-px-sm"
              :data-test="`payment-group-${entry.group ?? 'none'}`"
            >
              <q-item-section avatar>
                <q-icon
                  :name="entry.problem ? 'warning' : 'check_circle'"
                  :color="entry.problem ? 'warning' : 'positive'"
                />
              </q-item-section>
              <q-item-section>
                <div class="group">
                  <div class="group-text">
                    <q-item-label v-if="showGroups && entry.group">
                      {{ groupLabel(entry.group) }}
                    </q-item-label>
                    <q-item-label
                      v-if="entry.offer"
                      :caption="showGroups"
                    >
                      {{ entry.offer }}
                    </q-item-label>
                    <q-item-label
                      v-if="!entry.problem"
                      caption
                      data-test="payment-fund"
                    >
                      {{ t('intoFund', { fund: entry.fund }) }}
                    </q-item-label>
                    <q-item-label
                      v-if="entry.problem"
                      :caption="showGroups"
                    >
                      {{ entry.problem }}
                    </q-item-label>
                  </div>
                  <template v-if="can('event.finances.configure')">
                    <!-- Also the first fix for a problem: the group may just
                         point at the wrong fund. -->
                    <m-btn
                      v-if="entry.group"
                      :label="t('changeFund')"
                      :loading="opening === `choose:${entry.group}`"
                      icon="savings"
                      :tonal="!!entry.problem"
                      :text="!entry.problem"
                      primary
                      no-caps
                      :disable="financeStore.locked"
                      class="group-fund"
                      data-test="payment-change-fund"
                      @click="chooseFund(entry.group)"
                    />
                    <m-btn
                      v-if="entry.problem"
                      :label="entry.cashBox ? t('editFund') : t('addDetails')"
                      :loading="opening === `edit:${entry.group}`"
                      :icon="entry.cashBox ? 'edit' : 'add'"
                      text
                      primary
                      no-caps
                      :disable="financeStore.locked"
                      class="group-details"
                      data-test="payment-add-details"
                      @click="editFund(entry)"
                    />
                  </template>
                </div>
              </q-item-section>
            </q-item>
          </q-list>
          <div
            v-if="financeStore.locked"
            class="text-caption text-on-surface-variant q-px-sm"
            data-test="payment-locked"
          >
            {{ t('locked') }}
          </div>
        </div>
      </settings-section>

      <settings-section
        icon="request_quote"
        :title="t('requests')"
        :summary="t('requestsHint')"
      >
        <div class="column no-wrap fields">
          <div
            v-if="form.autoRequests && missingTemplate('payment_requested')"
            class="text-body2 text-warning"
            data-test="payment-request-template-missing"
          >
            {{ t('noTemplate') }}
          </div>
          <div>
            <q-toggle
              v-model="form.autoRequests"
              :label="t('autoRequests')"
              color="primary"
              data-test="payment-auto-requests"
            />
            <div class="text-caption text-on-surface-variant q-px-sm">
              {{
                form.autoRequests ? t('autoRequestsOn') : t('autoRequestsOff')
              }}
            </div>
          </div>
          <!-- Requests made by hand start from these too. -->
          <div class="field-grid">
            <q-select
              v-model="form.dueRule"
              :options="dueRules"
              :label="t('dueRuleLabel')"
              emit-value
              map-options
              outlined
              rounded
              data-test="payment-due-rule"
            />
            <event-date-input
              v-if="form.dueRule === 'FIXED_DATE'"
              v-model="form.dueDate"
              :label="t('dueDate')"
              :hint="form.dueDate ? undefined : t('dateMissing')"
              data-test="payment-due-date"
            />
            <q-input
              v-else
              v-model.number="form.dueDays"
              :label="
                form.dueRule === 'AFTER_REQUEST'
                  ? t('daysAfterRequest')
                  : t('daysBeforeStart')
              "
              :rules="[inRange('dueDays')]"
              type="number"
              :min="LIMITS.dueDays.min"
              :max="LIMITS.dueDays.max"
              outlined
              rounded
              hide-bottom-space
              data-test="payment-due-days"
            />
            <q-input
              v-model.number="form.minDueDays"
              :label="t('minDueDays')"
              :rules="[inRange('minDueDays')]"
              type="number"
              :min="LIMITS.minDueDays.min"
              :max="LIMITS.minDueDays.max"
              outlined
              rounded
              hide-bottom-space
              data-test="payment-min-due-days"
            />
            <div
              class="field-note text-caption text-on-surface-variant q-px-sm"
            >
              {{ t('minDueDaysHint') }}
            </div>
          </div>
        </div>

        <template
          v-if="canEditEmails"
          #actions
        >
          <m-btn
            :label="t('editEmail')"
            :to="{ name: EMAILS_ROUTE }"
            icon="email"
            text
            primary
            no-caps
          />
        </template>
      </settings-section>

      <settings-section
        icon="notifications_active"
        :title="t('reminders')"
        :summary="t('remindersHint')"
      >
        <div class="column no-wrap fields">
          <div
            v-if="form.autoReminders && missingTemplate('payment_reminder')"
            class="text-body2 text-warning"
            data-test="payment-reminder-template-missing"
          >
            {{ t('noTemplate') }}
          </div>
          <div>
            <q-toggle
              v-model="form.autoReminders"
              :label="t('autoReminders')"
              color="primary"
              data-test="payment-auto-reminders"
            />
            <div class="text-caption text-on-surface-variant q-px-sm">
              {{ t('autoRemindersHint') }}
            </div>
          </div>
          <div
            v-if="form.autoReminders"
            class="field-grid"
          >
            <q-input
              v-model.number="form.reminderAfterDays"
              :label="t('reminderAfterDays')"
              :rules="[inRange('reminderAfterDays')]"
              type="number"
              :min="LIMITS.reminderAfterDays.min"
              :max="LIMITS.reminderAfterDays.max"
              outlined
              rounded
              hide-bottom-space
              data-test="payment-reminder-after"
            />
            <q-input
              v-model.number="form.reminderIntervalDays"
              :label="t('reminderIntervalDays')"
              :rules="[inRange('reminderIntervalDays')]"
              type="number"
              :min="LIMITS.reminderIntervalDays.min"
              :max="LIMITS.reminderIntervalDays.max"
              outlined
              rounded
              hide-bottom-space
              data-test="payment-reminder-interval"
            />
            <q-input
              v-model.number="form.maxReminders"
              :label="t('maxReminders')"
              :rules="[inRange('maxReminders')]"
              type="number"
              :min="LIMITS.maxReminders.min"
              :max="LIMITS.maxReminders.max"
              outlined
              rounded
              hide-bottom-space
              data-test="payment-max-reminders"
            />
          </div>
        </div>

        <template
          v-if="canEditEmails"
          #actions
        >
          <m-btn
            :label="t('editEmail')"
            :to="{ name: EMAILS_ROUTE }"
            icon="email"
            text
            primary
            no-caps
          />
        </template>
      </settings-section>

      <div class="row items-center q-gutter-sm">
        <m-btn
          :label="t('save')"
          :loading="saving"
          :disable="!modified || incomplete"
          primary
          type="submit"
          data-test="payment-settings-save"
        />
        <m-btn
          :label="t('reset')"
          :disable="!modified || saving"
          primary
          text
          type="reset"
        />
      </div>
    </q-form>
  </page-state-handler>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { type QDialogOptions, useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import {
  PAYMENT_DUE_RULES,
  PAYMENT_OPTION_KINDS,
  type MessageTemplate,
  type PaymentCollectionGroup,
  type PaymentCollectionSettings,
  type PaymentCollectionUpdateData,
  type PaymentOption,
  type PaymentOptionKind,
} from '@inscriva/common/entities';
import {
  MAX_REFERENCE_TEXT,
  paymentOptions,
  transferReference,
} from '@inscriva/common/domain/payment';
import { formatIban } from '@inscriva/common/utils';
import PageHeader from '@/components/common/PageHeader.vue';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import SettingsSection from '@/components/common/SettingsSection.vue';
import EventDateInput from '@/components/event/EventDateInput.vue';
import FeeFundsDialog from '@/components/event/finances/fees/dialogs/FeeFundsDialog.vue';
import FinanceFundDialog from '@/components/event/finances/dialogs/FinanceFundDialog.vue';
import { useFeeStore } from '@/stores/fee-store';
import { useFinanceStore } from '@/stores/finance-store';
import { useFundStore } from '@/stores/fund-store';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useMessageTemplateService } from '@/services/MessageTemplateService';
import { useEventRouteAccess, usePermissions } from '@/composables/permissions';
import { useFeeRequest } from '@/composables/feeRequest';
import { useGroupLabel } from '@/composables/groupLabel';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { useRouteKey } from '@/composables/routeKey';
import { isDeepEqual } from '@/utils/deepEqual';
import { hasTemplateForTrigger } from '@/utils/messageTemplates';

const EMAILS_ROUTE = 'management.event.settings.emails';

// As the API accepts them.
const LIMITS = {
  dueDays: { min: 0, max: 365 },
  minDueDays: { min: 0, max: 365 },
  reminderAfterDays: { min: 0, max: 365 },
  reminderIntervalDays: { min: 1, max: 365 },
  maxReminders: { min: 1, max: 10 },
};

const quasar = useQuasar();
const { t } = useI18n();
const { can } = usePermissions();
const { canAccessRoute } = useEventRouteAccess();
const { to } = useObjectTranslation();
const groupLabel = useGroupLabel();
const { unverified } = useFeeRequest();
const feeStore = useFeeStore();
const financeStore = useFinanceStore();
const fundStore = useFundStore();
const eventStore = useEventDetailsStore();
const messageTemplateService = useMessageTemplateService();
const eventKey = useRouteKey('eventId');

void eventStore.fetchData();
void feeStore.fetchCollection();
// Whether the finances are locked, for those who could change a fund.
watch(
  () => can('event.finances.configure'),
  (allowed) => {
    if (allowed) {
      void financeStore.fetchData();
    }
  },
  { immediate: true },
);

const loading = computed(
  () => feeStore.collectionLoading || eventStore.isLoading,
);
const error = computed(() => feeStore.collectionError ?? eventStore.error);
const showGroups = computed(() => (eventStore.data?.countries.length ?? 0) > 1);
const canEditEmails = computed(() => canAccessRoute(EMAILS_ROUTE));

const form = ref<PaymentCollectionSettings>();
// What the form started from, to tell what was changed here.
const initial = ref<PaymentCollectionSettings>();

function take(settings: PaymentCollectionSettings) {
  form.value = { ...settings };
  initial.value = { ...settings };
}

/** Whether the choices made leave a field out: then it isn't saved either. */
function isHidden(
  key: keyof PaymentCollectionSettings,
  settings: PaymentCollectionSettings,
): boolean {
  switch (key) {
    case 'referenceText':
      return !settings.methods.includes('bank_transfer');
    case 'dueDate':
      return settings.dueRule !== 'FIXED_DATE';
    case 'dueDays':
      return settings.dueRule === 'FIXED_DATE';
    case 'reminderAfterDays':
    case 'reminderIntervalDays':
    case 'maxReminders':
      return !settings.autoReminders;
    default:
      return false;
  }
}

/** Only what was changed: another manager may have changed the rest. */
const changes = computed<PaymentCollectionUpdateData>(() => {
  const current = form.value;
  if (!current) {
    return {};
  }
  const keys = Object.keys(current) as (keyof PaymentCollectionSettings)[];

  return Object.fromEntries(
    keys
      .filter(
        (key) =>
          !isDeepEqual(current[key], initial.value?.[key]) &&
          !isHidden(key, current),
      )
      .map((key) => [key, current[key]]),
  );
});
const modified = computed(() => Object.keys(changes.value).length > 0);
const incomplete = computed(
  () =>
    form.value?.methods.length === 0 ||
    (form.value?.dueRule === 'FIXED_DATE' && !form.value.dueDate),
);

// Follows a reload, but never drops edits.
watch(
  () => feeStore.collection?.settings,
  (settings) => {
    if (settings && !modified.value) {
      take(settings);
    }
  },
  { immediate: true },
);

function reset() {
  if (initial.value) {
    take(initial.value);
  }
}

const saving = ref(false);

async function submit() {
  if (!modified.value || incomplete.value) {
    return;
  }
  saving.value = true;
  try {
    const { settings } = await feeStore.updateCollection(changes.value);
    take(settings);
  } catch {
    // Reported by the store.
  } finally {
    saving.value = false;
  }
}

function inRange(key: keyof typeof LIMITS) {
  const { min, max } = LIMITS[key];
  return (value: unknown) =>
    (Number.isInteger(value) &&
      (value as number) >= min &&
      (value as number) <= max) ||
    t('range', { min, max });
}

const dueRules = computed(() =>
  PAYMENT_DUE_RULES.map((value) => ({ value, label: t(`dueRule.${value}`) })),
);

// Not everyone may read templates: unknown counts as there.
const templates = ref<MessageTemplate[] | null>(null);
watch(
  () => can('event.message_templates.view'),
  (allowed) => {
    const eventId = eventKey();
    if (allowed && eventId) {
      void messageTemplateService
        .fetchMessageTemplates(eventId)
        .then((list) => (templates.value = list))
        .catch(() => undefined);
    }
  },
  { immediate: true },
);

function missingTemplate(trigger: string): boolean {
  const groups = feeStore.collection?.groups ?? [];
  return groups.some(
    ({ group }) => !hasTemplateForTrigger(templates.value, trigger, group),
  );
}

const METHOD_ICONS: Record<PaymentOptionKind, string> = {
  bank_transfer: 'account_balance',
  cash: 'payments',
};
const methodOptions = computed(() =>
  PAYMENT_OPTION_KINDS.map((value) => ({
    value,
    icon: METHOD_ICONS[value],
    label: t(`method.${value}`),
    hint: t(`methodHint.${value}`),
  })),
);

// Kept in one order, so ticking a method off and on again is no change.
const methods = computed<PaymentOptionKind[]>({
  get: () => form.value?.methods ?? [],
  set: (chosen) => {
    if (form.value) {
      form.value.methods = PAYMENT_OPTION_KINDS.filter((kind) =>
        chosen.includes(kind),
      );
    }
  },
});

const eventName = computed(() => to(eventStore.data?.name));
const referenceExample = computed(() =>
  transferReference('K7MX-0042', form.value?.referenceText ?? eventName.value),
);

/** Each group's ways to pay as chosen now, and what is missing for them. */
const groups = computed(() =>
  (feeStore.collection?.groups ?? []).map((entry) => {
    const options = paymentOptions(entry.bankAccount, methods.value);

    return {
      group: entry.group,
      fundId: entry.fundId,
      fund: to(entry.fundName),
      cashBox: entry.cashBox,
      offer: options.map((option) => describeOption(option, entry)).join(' · '),
      problem: problemOf(entry, options),
    };
  }),
);

function describeOption(
  option: PaymentOption,
  entry: PaymentCollectionGroup,
): string {
  return option.kind === 'cash'
    ? t('cash')
    : t('transfer', {
        iban: formatIban(option.iban),
        holder: option.holder ?? to(entry.fundName),
      });
}

function problemOf(
  entry: PaymentCollectionGroup,
  options: PaymentOption[],
): string | null {
  const noTransfer =
    methods.value.includes('bank_transfer') && entry.bankAccount === null;
  // A cash box with cash allowed is as it should be.
  if (!noTransfer || (entry.cashBox && options.length > 0)) {
    return null;
  }
  const fund = to(entry.fundName);

  return [
    entry.cashBox ? t('cashBox', { fund }) : t('noDetails', { fund }),
    options.length === 0 ? t('notAsked') : null,
  ]
    .filter(Boolean)
    .join(' ');
}

// The button whose dialog is loading.
const opening = ref<string>();

/** Fixed in a dialog of the finances, then the groups are read again. */
async function openFix(
  button: string,
  load: () => Promise<unknown>,
  dialog: QDialogOptions,
) {
  opening.value = button;
  try {
    await load();
  } finally {
    opening.value = undefined;
  }
  quasar.dialog(dialog).onDismiss(() => {
    void feeStore.reloadCollection();
  });
}

/** Another fund for the group's fees, moving its payments along if wanted. */
function chooseFund(group: string) {
  return openFix(
    `choose:${group}`,
    () =>
      Promise.all([
        fundStore.fetchData({ transfers: false }),
        feeStore.fetchData(),
        // Whether the finances are locked.
        financeStore.fetchData(),
      ]),
    { component: FeeFundsDialog, componentProps: { forGroup: group } },
  );
}

/** The fund stays; its bank details are added. */
function editFund(entry: { group: string | null; fundId: string }) {
  return openFix(
    `edit:${entry.group}`,
    () => fundStore.fetchData({ transfers: false }),
    {
      component: FinanceFundDialog,
      componentProps: { editFundId: entry.fundId },
    },
  );
}
</script>

<style scoped>
.payment-settings {
  max-width: 960px;
}

/* One gap everywhere: gutters and field margins would add up unevenly. */
.fields,
.field-grid {
  gap: 16px;
}

.field-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  align-items: start;
}

.method {
  border: 1px solid var(--md3-outline-variant);
}

.method--selected {
  border-color: var(--md3-primary);
  background: var(--md3-secondary-container);
  color: var(--md3-on-secondary-container);
}

/* Buttons below the text on a phone; the fund's beside it with more room. */
.group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.group-text {
  flex: 1 0 100%;
  min-width: 0;
}

@media (min-width: 600px) {
  .group {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0 16px;
  }

  .group-fund {
    grid-area: 1 / 2 / span 2;
  }

  .group-details {
    grid-area: 2 / 1;
    justify-self: start;
    margin-top: 8px;
  }
}

/* Belongs to the fields above it, so it sits closer. */
.field-note {
  grid-column: 1 / -1;
  margin-top: -8px;
}

@media (max-width: 599px) {
  .payment-settings-page {
    padding-top: 24px;
  }
}
</style>

<i18n lang="yaml" locale="en">
title: 'Payments'
subtitle: 'When and how registrations are asked to pay.'
howToPayHint: 'Each group pays into the fund its fees go to.'
addDetails: 'Add bank details'
editFund: 'Edit fund'
locked: 'The finances are locked, so funds can’t be changed.'
changeFund: 'Change fund'
intoFund: 'Received in “{fund}”'
requests: 'Payment requests'
requestsHint: 'Asking accepted registrations to pay.'
reminders: 'Reminders'
remindersHint: 'Following up on payments past their due date.'
editEmail: 'Edit email'
dateMissing: 'Choose a date to save.'
range: 'A whole number from {min} to {max}'
save: 'Save'
reset: 'Reset'
howToPay: 'How to pay'
transfer: 'Bank transfer to {iban} ({holder})'
cash: 'Cash at the event'
noDetails: '“{fund}” has no bank details.'
cashBox: '“{fund}” is a cash box and takes no transfers.'
notAsked: 'This group is not asked to pay.'
method:
  bank_transfer: 'Bank transfer'
  cash: 'Cash'
referenceText: 'Text after the payment reference'
referenceHint: 'If empty, the event’s name. Example: {example}'
methodHint:
  bank_transfer: 'To the account of the group’s fund'
  cash: 'Paid at the event'
methodMissing: 'Choose at least one way to pay.'
autoRequests: 'Request payment on acceptance'
autoRequestsOn: 'Each registration gets the “Payment requested” email right after it is accepted.'
autoRequestsOff: 'You request payments yourself in the fees overview, one by one or all at once.'
noTemplate: 'The email template is missing or paused for some groups: they get no email.'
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
title: 'Zahlungen'
subtitle: 'Wann und wie Anmeldungen zur Zahlung aufgefordert werden.'
howToPayHint: 'Jede Gruppe zahlt in die Kasse, an die ihre Beiträge gehen.'
addDetails: 'Bankverbindung eintragen'
editFund: 'Kasse bearbeiten'
locked: 'Die Finanzen sind gesperrt, deshalb lassen sich Kassen nicht ändern.'
changeFund: 'Kasse ändern'
intoFund: 'Geht in „{fund}“'
requests: 'Zahlungsaufforderungen'
requestsHint: 'Angenommene Anmeldungen zur Zahlung auffordern.'
reminders: 'Erinnerungen'
remindersHint: 'An Zahlungen nach der Fälligkeit erinnern.'
editEmail: 'E-Mail bearbeiten'
dateMissing: 'Wähle ein Datum, um zu speichern.'
range: 'Eine ganze Zahl von {min} bis {max}'
save: 'Speichern'
reset: 'Zurücksetzen'
howToPay: 'So wird bezahlt'
transfer: 'Überweisung auf {iban} ({holder})'
cash: 'Bar bei der Veranstaltung'
noDetails: 'Bei „{fund}“ ist keine Bankverbindung hinterlegt.'
cashBox: '„{fund}“ ist eine Barkasse und nimmt keine Überweisungen an.'
notAsked: 'Diese Gruppe wird nicht zur Zahlung aufgefordert.'
method:
  bank_transfer: 'Überweisung'
  cash: 'Barzahlung'
referenceText: 'Zusatz im Verwendungszweck'
referenceHint: 'Wenn leer: der Name der Veranstaltung. Beispiel: {example}'
methodHint:
  bank_transfer: 'Auf das Konto der Kasse der Gruppe'
  cash: 'Wird vor Ort bezahlt'
methodMissing: 'Wähle mindestens eine Zahlungsart.'
autoRequests: 'Zahlung bei Annahme anfordern'
autoRequestsOn: 'Jede Anmeldung erhält direkt nach der Annahme die E-Mail „Zahlung angefordert“.'
autoRequestsOff: 'Du forderst Zahlungen selbst in der Beitragsübersicht an, einzeln oder alle auf einmal.'
noTemplate: 'Die E-Mail-Vorlage fehlt oder ist für manche Gruppen pausiert: Sie erhalten keine E-Mail.'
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
title: 'Paiements'
subtitle: 'Quand et comment le paiement est demandé aux inscriptions.'
howToPayHint: 'Chaque groupe paie à la caisse qui reçoit ses frais.'
addDetails: 'Ajouter les coordonnées bancaires'
editFund: 'Modifier la caisse'
locked: 'Les finances sont verrouillées : les caisses ne peuvent pas être modifiées.'
changeFund: 'Changer de caisse'
intoFund: 'Versé dans « {fund} »'
requests: 'Demandes de paiement'
requestsHint: 'Demander le paiement aux inscriptions acceptées.'
reminders: 'Rappels'
remindersHint: 'Relancer les paiements après l’échéance.'
editEmail: 'Modifier l’e-mail'
dateMissing: 'Choisissez une date pour enregistrer.'
range: 'Un nombre entier de {min} à {max}'
save: 'Enregistrer'
reset: 'Réinitialiser'
howToPay: 'Comment payer'
transfer: 'Virement sur {iban} ({holder})'
cash: 'En espèces sur place'
noDetails: '« {fund} » n’a pas de coordonnées bancaires.'
cashBox: '« {fund} » est une caisse en espèces et n’accepte pas de virements.'
notAsked: 'Ce groupe ne reçoit aucune demande de paiement.'
method:
  bank_transfer: 'Virement'
  cash: 'Espèces'
referenceText: 'Texte après la référence de paiement'
referenceHint: 'Si vide, le nom de l’événement. Exemple : {example}'
methodHint:
  bank_transfer: 'Sur le compte de la caisse du groupe'
  cash: 'Payé sur place'
methodMissing: 'Choisissez au moins un mode de paiement.'
autoRequests: 'Demander le paiement à l’acceptation'
autoRequestsOn: 'Chaque inscription reçoit l’e-mail « Paiement demandé » dès son acceptation.'
autoRequestsOff: 'Vous demandez vous-même les paiements dans l’aperçu des frais, un par un ou tous à la fois.'
noTemplate: 'Le modèle d’e-mail manque ou est en pause pour certains groupes : ils ne reçoivent pas d’e-mail.'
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
title: 'Płatności'
subtitle: 'Kiedy i jak zgłoszenia są proszone o płatność.'
howToPayHint: 'Każda grupa płaci do kasy, do której trafiają jej opłaty.'
addDetails: 'Dodaj dane bankowe'
editFund: 'Edytuj kasę'
locked: 'Finanse są zablokowane, więc kas nie można zmienić.'
changeFund: 'Zmień kasę'
intoFund: 'Trafia do „{fund}”'
requests: 'Prośby o płatność'
requestsHint: 'Proszenie zaakceptowanych zgłoszeń o płatność.'
reminders: 'Przypomnienia'
remindersHint: 'Przypominanie o płatnościach po terminie.'
editEmail: 'Edytuj e-mail'
dateMissing: 'Wybierz datę, aby zapisać.'
range: 'Liczba całkowita od {min} do {max}'
save: 'Zapisz'
reset: 'Resetuj'
howToPay: 'Sposób płatności'
transfer: 'Przelew na {iban} ({holder})'
cash: 'Gotówką na miejscu'
noDetails: '„{fund}” nie ma danych bankowych.'
cashBox: '„{fund}” to kasa gotówkowa i nie przyjmuje przelewów.'
notAsked: 'Ta grupa nie otrzyma prośby o płatność.'
method:
  bank_transfer: 'Przelew'
  cash: 'Gotówka'
referenceText: 'Dopisek w tytule przelewu'
referenceHint: 'Jeśli puste: nazwa wydarzenia. Przykład: {example}'
methodHint:
  bank_transfer: 'Na konto kasy grupy'
  cash: 'Płatne na miejscu'
methodMissing: 'Wybierz co najmniej jeden sposób płatności.'
autoRequests: 'Proś o płatność po akceptacji'
autoRequestsOn: 'Każde zgłoszenie otrzymuje e-mail „Prośba o płatność” zaraz po akceptacji.'
autoRequestsOff: 'Samodzielnie prosisz o płatności w przeglądzie opłat, pojedynczo lub o wszystkie naraz.'
noTemplate: 'Szablonu e-mail brakuje lub jest wstrzymany dla niektórych grup: nie otrzymają e-maila.'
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
title: 'Platby'
subtitle: 'Kdy a jak jsou registrace vyzývány k platbě.'
howToPayHint: 'Každá skupina platí do pokladny, kam jdou její poplatky.'
addDetails: 'Doplnit bankovní spojení'
editFund: 'Upravit pokladnu'
locked: 'Finance jsou uzamčené, pokladny proto nelze změnit.'
changeFund: 'Změnit pokladnu'
intoFund: 'Jde do „{fund}“'
requests: 'Výzvy k platbě'
requestsHint: 'Vyžádání platby od přijatých registrací.'
reminders: 'Upomínky'
remindersHint: 'Upomínání plateb po splatnosti.'
editEmail: 'Upravit e-mail'
dateMissing: 'Pro uložení vyberte datum.'
range: 'Celé číslo od {min} do {max}'
save: 'Uložit'
reset: 'Obnovit'
howToPay: 'Jak platit'
transfer: 'Převodem na {iban} ({holder})'
cash: 'V hotovosti na místě'
noDetails: 'U „{fund}“ chybí bankovní spojení.'
cashBox: '„{fund}“ je hotovostní pokladna a převody nepřijímá.'
notAsked: 'Tato skupina výzvu k platbě nedostane.'
method:
  bank_transfer: 'Převod'
  cash: 'Hotovost'
referenceText: 'Doplněk ve zprávě pro příjemce'
referenceHint: 'Pokud je prázdné, název akce. Příklad: {example}'
methodHint:
  bank_transfer: 'Na účet pokladny skupiny'
  cash: 'Platí se na místě'
methodMissing: 'Vyberte alespoň jeden způsob platby.'
autoRequests: 'Vyžádat platbu při přijetí'
autoRequestsOn: 'Každá registrace dostane hned po přijetí e-mail „Platba vyžádána“.'
autoRequestsOff: 'Platby vyžaduješ ručně v přehledu poplatků, jednotlivě nebo všechny najednou.'
noTemplate: 'E-mailová šablona u některých skupin chybí nebo je pozastavená: e-mail nedostanou.'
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
