<template>
  <!-- Its top stays put: switching views must not move the header and
       chips, while the dialog still fits each view's height. -->
  <responsive-dialog
    ref="dialogRef"
    anchor-top
    :snap-points="[0.6, 'full']"
    @hide="onDialogHide"
  >
    <q-card
      v-if="registration"
      class="details-card column no-wrap"
      :class="sheet ? 'details-card--sheet' : 'rounded-xl'"
      :style="
        sheet ? undefined : { width: 'min(960px, 95vw)', maxWidth: 'none' }
      "
      :flat="sheet"
    >
      <registration-dialog-header :registration="registration">
        <m-btn
          v-if="
            registration.status === 'PENDING' && can('event.registrations.edit')
          "
          :label="sheet ? undefined : t('action.review')"
          :color="registration.displayedProofRecords ? 'error' : 'primary'"
          icon="rule"
          unelevated
          :rounded="!sheet"
          :round="sheet"
          dense
          :class="{ 'q-px-md': !sheet }"
          data-test="registration-review-header"
          @click="review(registration)"
        >
          <!-- On a phone only the icon fits beside the name. -->
          <q-tooltip v-if="sheet">{{ t('action.review') }}</q-tooltip>
        </m-btn>
        <!-- A sheet of actions on a phone, where a dropdown is hard to hit. -->
        <responsive-menu
          class="header-btn"
          dense
          :label="t('action.menu')"
          :title="fullName"
          data-test="registration-details-menu"
        >
          <registration-action-list
            :registration="registration"
            in-details
          >
            <q-item
              clickable
              :disable="!event"
              @click="showFormData"
            >
              <q-item-section avatar>
                <q-icon name="description" />
              </q-item-section>
              <q-item-section>
                {{ t('action.showFormData') }}
              </q-item-section>
            </q-item>
            <!-- Also in the overview's body; here for the table views. -->
            <q-item
              clickable
              data-test="registration-history-action"
              @click="showHistory"
            >
              <q-item-section avatar>
                <q-icon name="history" />
              </q-item-section>
              <q-item-section>
                {{ t('history.title') }}
              </q-item-section>
            </q-item>
            <!-- Only here, not on every row: a data request is about one
                 person, looked up first. -->
            <q-item
              v-if="can('event.registrations.export')"
              clickable
              data-test="registration-export"
              @click="exportData"
            >
              <q-item-section avatar>
                <q-icon name="download" />
              </q-item-section>
              <q-item-section>
                <!-- Plain like the other actions; only the caption is a label. -->
                {{ t('action.exportData') }}
                <q-item-label caption>
                  {{ t('action.exportDataCaption') }}
                </q-item-label>
              </q-item-section>
            </q-item>
          </registration-action-list>
        </responsive-menu>

        <q-btn
          v-close-popup
          class="header-btn"
          dense
          flat
          icon="close"
          round
          @click="onDialogCancel"
        >
          <q-tooltip>
            {{ t('action.close') }}
          </q-tooltip>
        </q-btn>
      </registration-dialog-header>

      <!-- The event's tables, one registration at a time: only those the
           registration appears in. The active one is kept in view. -->
      <horizontal-scroller
        v-if="templateChips.length > 0"
        ref="chipScroller"
        class="template-chips"
        arrows
        data-test="registration-template-chips"
      >
        <div
          ref="chipRow"
          class="chip-row row no-wrap"
        >
          <filter-chip
            :active="!activeTemplate"
            clickable
            data-chip="overview"
            data-test="registration-template-chip-overview"
            @click="selectedTemplateId = null"
          >
            {{ t('overview') }}
          </filter-chip>
          <filter-chip
            v-for="chip in templateChips"
            :key="chip.id"
            :active="activeTemplate?.id === chip.id"
            clickable
            :data-chip="chip.id"
            :data-test="`registration-template-chip-${chip.id}`"
            @click="selectedTemplateId = chip.id"
          >
            {{ to(chip.title) }}
          </filter-chip>
        </div>
      </horizontal-scroller>

      <div
        v-if="activeTemplate && event"
        class="col scroll"
      >
        <registration-template-card
          :registration
          :template="activeTemplate"
          :event
        />
      </div>

      <!-- Narrow: one column, the fee right after the facts. Wide: the facts
           span the top, contact and fee sit side by side below. -->
      <div
        v-else
        class="details-body col scroll"
      >
        <div class="details-grid">
          <section
            v-if="personalRows.length"
            class="area-wide"
          >
            <div class="section-title">{{ t('section.personal') }}</div>
            <div class="fact-grid">
              <div
                v-for="row in personalRows"
                :key="row.key"
                class="fact rounded-lg"
              >
                <div class="fact-label row items-center no-wrap">
                  <country-icon
                    v-if="row.country"
                    :country="row.country"
                    class="q-mr-sm"
                  />
                  <q-icon
                    v-else
                    :name="row.icon"
                    size="18px"
                    class="fact-icon q-mr-sm"
                  />
                  <span class="ellipsis">{{ row.label }}</span>
                </div>
                <div class="fact-value">
                  {{ row.value }}
                </div>
                <span
                  v-if="row.badge"
                  class="row-badge rounded-full"
                >
                  {{ row.badge }}
                </span>
              </div>
            </div>
          </section>

          <section
            v-if="event && internalSections.length > 0"
            class="area-wide"
            data-test="registration-internal-fields"
          >
            <template
              v-for="section in internalSections"
              :key="section.title"
            >
              <div class="section-title">{{ section.title }}</div>
              <registration-template-card
                class="internal-card"
                :registration
                :template="section.template"
                :event
              />
            </template>
          </section>

          <!-- Wide: one column beside contact. Narrow: its children join the
               grid, and history moves to the end. -->
          <div class="area-side side-column">
            <registration-fee-section :registration-id />

            <section class="history-link">
              <div class="section-title">{{ t('history.title') }}</div>
              <q-list class="segmented-list">
                <q-item
                  class="segment"
                  clickable
                  data-test="registration-history"
                  @click="showHistory"
                >
                  <q-item-section avatar>
                    <div class="row-icon">
                      <q-icon
                        name="history"
                        size="20px"
                      />
                    </div>
                  </q-item-section>
                  <q-item-section class="overflow-hidden">
                    <q-item-label class="row-value ellipsis">
                      {{ t('history.caption') }}
                    </q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <q-icon name="chevron_right" />
                  </q-item-section>
                </q-item>
                <q-item
                  v-if="proofRecords"
                  class="segment"
                  clickable
                  data-test="registration-proof"
                  @click="showProof(proofRecords)"
                >
                  <q-item-section avatar>
                    <div class="row-icon">
                      <q-icon
                        name="verified"
                        size="20px"
                      />
                    </div>
                  </q-item-section>
                  <q-item-section class="overflow-hidden">
                    <q-item-label class="row-value ellipsis">
                      {{ t('history.proof') }}
                    </q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <q-icon name="chevron_right" />
                  </q-item-section>
                </q-item>
              </q-list>
            </section>
          </div>

          <!-- One column beside the fee: its sections stack, not each sized
               to the row of the side column. -->
          <div
            v-if="
              languages.length ||
              emails?.length ||
              phoneNumbers.length ||
              hasAddress
            "
            class="area-main main-column"
          >
            <!-- As answered: no level is assumed from the group. -->
            <section
              v-if="languages.length"
              data-test="registration-languages"
            >
              <div class="section-title row items-baseline no-wrap">
                <span>{{ t('section.languages') }}</span>
                <span
                  v-if="isBilingual"
                  class="section-note q-ml-sm"
                >
                  · {{ t('field.bilingual') }}
                  <q-tooltip>{{ t('field.bilingualHint') }}</q-tooltip>
                </span>
              </div>
              <div class="language-list segmented-list">
                <div
                  v-for="entry in languages"
                  :key="entry.language"
                  class="language-row row items-center no-wrap"
                >
                  <span class="language-name col ellipsis">
                    {{ entry.name }}
                  </span>
                  <span class="language-level">{{ entry.label }}</span>
                  <div
                    class="level-meter row no-wrap"
                    role="img"
                    :aria-label="entry.label"
                  >
                    <span
                      v-for="step in LEVEL_STEPS"
                      :key="step"
                      class="level-step rounded-full"
                      :class="{ 'level-step--on': step <= entry.rank }"
                    />
                  </div>
                </div>
              </div>
            </section>

            <section v-if="emails?.length || phoneNumbers.length || hasAddress">
              <div class="section-title">{{ t('section.contact') }}</div>
              <q-list class="segmented-list">
                <q-item
                  v-for="email in emails"
                  :key="email"
                  :href="`mailto:${email}`"
                  class="segment"
                  clickable
                  tag="a"
                >
                  <q-item-section avatar>
                    <div class="row-icon">
                      <q-icon
                        name="email"
                        size="20px"
                      />
                    </div>
                  </q-item-section>
                  <q-item-section class="overflow-hidden">
                    <q-item-label class="row-label">
                      {{ t('field.email') }}
                    </q-item-label>
                    <q-item-label class="row-value row-value--link ellipsis">
                      {{ email }}
                    </q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <q-btn
                      class="row-action"
                      flat
                      icon="content_copy"
                      round
                      size="sm"
                      @click.stop.prevent="copy(email)"
                    >
                      <q-tooltip>
                        {{ t('action.copy') }}
                      </q-tooltip>
                    </q-btn>
                  </q-item-section>
                </q-item>

                <q-item
                  v-for="phoneNumber in phoneNumbers"
                  :key="phoneNumber"
                  :href="`tel:${phoneNumber.replace(/\s/g, '')}`"
                  class="segment"
                  clickable
                  tag="a"
                >
                  <q-item-section avatar>
                    <div class="row-icon">
                      <q-icon
                        name="phone"
                        size="20px"
                      />
                    </div>
                  </q-item-section>
                  <q-item-section class="overflow-hidden">
                    <q-item-label class="row-label">
                      {{ t('field.phone') }}
                    </q-item-label>
                    <q-item-label class="row-value row-value--link ellipsis">
                      {{ phoneNumber }}
                    </q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <q-btn
                      class="row-action"
                      flat
                      icon="content_copy"
                      round
                      size="sm"
                      @click.stop.prevent="copy(phoneNumber)"
                    >
                      <q-tooltip>
                        {{ t('action.copy') }}
                      </q-tooltip>
                    </q-btn>
                  </q-item-section>
                </q-item>

                <q-item
                  v-if="hasAddress"
                  class="segment"
                >
                  <q-item-section avatar>
                    <div class="row-icon">
                      <q-icon
                        name="home"
                        size="20px"
                      />
                    </div>
                  </q-item-section>
                  <q-item-section>
                    <q-item-label class="row-label">
                      {{ t('section.address') }}
                    </q-item-label>
                    <q-item-label class="row-value">
                      <div v-if="street">{{ street }}</div>
                      <div v-if="city">{{ city }}</div>
                      <div v-if="country">{{ country }}</div>
                    </q-item-label>
                  </q-item-section>
                </q-item>
              </q-list>
            </section>
          </div>

          <div
            v-if="!hasDetails"
            class="area-main empty-state column flex-center text-center q-pa-xl"
          >
            <q-icon
              name="inbox"
              size="40px"
            />
            <div class="text-body2 q-mt-sm">
              {{ t('empty') }}
            </div>
          </div>
        </div>
      </div>
    </q-card>
  </responsive-dialog>
</template>

<script setup lang="ts">
import { copyToClipboard, useDialogPluginComponent, useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { computed, nextTick, ref, toRef, useTemplateRef, watch } from 'vue';
import { useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { countryName } from '@/utils/countries';
import { formatPhoneNumber } from '@/utils/formatPhoneNumber';
import { useRegistrationHelper } from '@/composables/registrationHelper';
import {
  type LanguageSkillEntry,
  useLanguageSkills,
} from '@/composables/languageSkills';
import { useRegistrationsStore } from '@/stores/registration-store';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { usePermissions } from '@/composables/permissions';
import { useRegistrationDecision } from '@/components/event/table/registrationDecision';
import RegistrationActionList from '@/components/event/table/RegistrationActionList.vue';
import RegistrationDialogHeader from '@/components/event/table/dialogs/RegistrationDialogHeader.vue';
import RegistrationFormViewDialog from '@/components/event/table/dialogs/RegistrationFormViewDialog.vue';
import RegistrationTimelineDialog from '@/components/event/table/dialogs/RegistrationTimelineDialog.vue';
import RegistrationFeeSection from '@/components/event/finances/fees/RegistrationFeeSection.vue';
import RegistrationProofDialog from '@/components/event/table/dialogs/RegistrationProofDialog.vue';
import type { ProofRecords } from '@inscriva/common/entities';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import FilterChip from '@/components/common/FilterChip.vue';
import ResponsiveMenu from '@/components/common/ResponsiveMenu.vue';
import HorizontalScroller from '@/components/common/HorizontalScroller.vue';
import RegistrationTemplateCard from '@/components/event/table/RegistrationTemplateCard.vue';
import { hasInternalValue } from '@inscriva/common/form';
import { useInternalFieldStore } from '@/stores/internal-field-store';
import { useTemplateStore } from '@/stores/template-store';
import { useTableSettings } from '@/composables/tableSettings';
import { eventPhaseOf } from '@/composables/eventPhase';
import { templateFilter } from '@/components/event/table/tableTemplateView';
import {
  formQuestionColumns,
  useTableTemplateList,
} from '@/components/event/table/useTableTemplateList';
import type { CTableTemplate } from '@/types/CTableTemplate';

defineEmits([...useDialogPluginComponent.emits]);

const quasar = useQuasar();
// Mirrors ResponsiveDialog's switch to a bottom sheet.
const sheet = computed<boolean>(() => quasar.screen.lt.sm);
// eslint-disable-next-line @typescript-eslint/unbound-method
const { t, te, d, locale } = useI18n();
const { t: gt } = useI18n({ useScope: 'global' });
const { to } = useObjectTranslation();
const registrationHelper = useRegistrationHelper();
const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent();
const route = useRoute();

const { registrationId, templateId } = defineProps<{
  registrationId: string;
  /** The table template to open on; without one, the overview. */
  templateId?: string | undefined;
}>();

const registrationsStore = useRegistrationsStore();
const { data: registrations } = storeToRefs(registrationsStore);
const { can } = usePermissions();
const { review } = useRegistrationDecision();
const { data: event } = storeToRefs(useEventDetailsStore());
const eventId = String(route.params.eventId);

// Reactive lookup instead of a static snapshot, so edits made elsewhere
// (e.g. the table's inline cell editors) are reflected while the dialog is open.
const registration = computed(() =>
  registrations.value?.find((r) => r.id === registrationId),
);

// Close automatically if the registration is deleted while the dialog is open.
watch(registration, (value) => {
  if (!value) {
    dialogRef.value?.hide();
  }
});

// Loaded here too: the sheet opens from pages without the table. A no-op
// where the templates are already loaded.
const templateStore = useTemplateStore();
const { data: storedTemplates } = storeToRefs(templateStore);
void templateStore.fetchData();
// Read only: the registrations table writes the table settings.
const { settings: tableSettings } = useTableSettings();

const internalFieldStore = useInternalFieldStore();
const { data: internalFields } = storeToRefs(internalFieldStore);
void internalFieldStore.fetchData();

const { visibleTemplates, findTemplate, internalFieldsTemplate } =
  useTableTemplateList({
    questions: computed(() => formQuestionColumns(event.value?.form)),
    templates: computed(() => storedTemplates.value ?? []),
    internalFields: computed(() => internalFields.value ?? []),
    event,
    phase: computed(() =>
      event.value ? eventPhaseOf(event.value) : undefined,
    ),
    showPlainTemplate: toRef(() => tableSettings.showPlainTemplate),
  });

// Only the tables the registration appears in. The one it was opened from
// stays even when hidden (a dashboard link, the plain table turned off), as in
// the table's own picker.
const templateChips = computed<CTableTemplate[]>(() => {
  const value = registration.value;
  if (!value) {
    return [];
  }

  const opened = findTemplate(templateId);
  const candidates =
    opened?.hidden === true
      ? [...visibleTemplates.value, opened]
      : visibleTemplates.value;

  return candidates.filter((template) => templateFilter(template)(value));
});

// The user's pick (null: the overview). A table it no longer appears in, after
// a status change say, gives way to the overview.
const selectedTemplateId = ref<string | null>(templateId ?? null);

const activeTemplate = computed<CTableTemplate | null>(
  () =>
    templateChips.value.find(
      (template) => template.id === selectedTemplateId.value,
    ) ?? null,
);

const chipScroller =
  useTemplateRef<InstanceType<typeof HorizontalScroller>>('chipScroller');
const chipRow = useTemplateRef<HTMLElement>('chipRow');

// The active chip may sit past the edge: brought into view when the chips
// first appear (at once) and on every switch (smoothly).
let chipsRevealed = false;
watch(
  [
    () => activeTemplate.value?.id ?? 'overview',
    () => templateChips.value.length,
  ],
  async ([active]) => {
    await nextTick();
    const chip = chipRow.value?.querySelector<HTMLElement>(
      `[data-chip="${active}"]`,
    );
    if (!chip) {
      return;
    }

    chipScroller.value?.reveal(chip, chipsRevealed ? 'smooth' : 'instant');
    chipsRevealed = true;
  },
  { immediate: true },
);

const emails = computed<string[] | null>(() => {
  const values = registration.value?.computedData.emails;

  if (!values) {
    return null;
  }

  const normalizeEmail = (email: string): string => email.trim().toLowerCase();

  return [...new Set(values.map(normalizeEmail).filter(Boolean))];
});

// Formatted before deduplicating, so one number entered twice in different
// notations is listed once.
const phoneNumbers = computed<string[]>(() => {
  const value = registration.value;
  if (!value?.computedData.phoneNumbers) {
    return [];
  }

  const countries = {
    country: registrationHelper.country(value),
    eventCountries: event.value?.countries ?? [],
  };

  return [
    ...new Set(
      value.computedData.phoneNumbers
        .map((phoneNumber) => phoneNumber.trim())
        .filter(Boolean)
        .map((phoneNumber) => formatPhoneNumber(phoneNumber, countries)),
    ),
  ];
});

const hasAddress = computed<boolean>(() => {
  const addr = registration.value?.computedData.address;
  return !!(addr?.street || addr?.city || addr?.zipCode || addr?.country);
});

// Known values are translated; anything else (custom form options) is shown as-is.
function translateOr(prefix: string, value: string | null): string {
  if (!value) {
    return '';
  }
  const key = `${prefix}.${value}`;
  return te(key) ? t(key) : value;
}

const translatedGender = computed<string>(() =>
  translateOr('gender', registration.value?.computedData.gender ?? null),
);

const translatedRole = computed<string>(() =>
  translateOr('role', registration.value?.computedData.role ?? null),
);

const formattedDateOfBirth = computed<string>(() => {
  const dob = registration.value?.computedData.dateOfBirth;
  // Same format as the table's date cells
  return dob ? d(dob, { dateStyle: 'medium' }) : '';
});

const ageBadge = computed<string | undefined>(() => {
  const age = registration.value
    ? registrationHelper.age(registration.value)
    : undefined;
  return age !== undefined ? t('field.age', { age }) : undefined;
});

const street = computed<string | null>(
  () => registration.value?.computedData.address.street ?? null,
);

const city = computed<string | null>(() => {
  const { zipCode, city } = registration.value?.computedData.address ?? {};
  return [zipCode, city].filter(Boolean).join(' ') || null;
});

const country = computed<string | null>(
  () =>
    translateOr(
      'country',
      registration.value?.computedData.address.country ?? null,
    ) || null,
);

interface DetailRow {
  key: string;
  icon: string;
  // Shows this country's flag in place of the icon.
  country?: string;
  label: string;
  value: string;
  badge?: string | undefined;
}

// As in GenderTableCell; custom form options keep the generic icon.
const GENDER_ICONS: Record<string, string> = {
  m: 'male',
  f: 'female',
  d: 'transgender',
};

const personalRows = computed<DetailRow[]>(() => {
  const value = registration.value;
  if (!value) {
    return [];
  }

  const data = value.computedData;
  const rows: DetailRow[] = [];

  if (data.dateOfBirth) {
    rows.push({
      key: 'dateOfBirth',
      icon: 'cake',
      label: t('field.dateOfBirth'),
      value: formattedDateOfBirth.value,
      badge: ageBadge.value,
    });
  }
  if (data.gender) {
    rows.push({
      key: 'gender',
      icon: GENDER_ICONS[data.gender] ?? 'wc',
      label: t('field.gender'),
      value: translatedGender.value,
    });
  }
  // With the role and room: how the person takes part. Only meaningful when
  // the event has several groups.
  if (value.group && (event.value?.countries.length ?? 0) > 1) {
    rows.push({
      key: 'group',
      icon: 'flag',
      country: value.group,
      label: t('field.group'),
      value: countryName(value.group, locale.value),
    });
  }
  if (data.role) {
    rows.push({
      key: 'role',
      icon: 'work',
      label: t('field.role'),
      value: translatedRole.value,
    });
  }
  if (value.room) {
    rows.push({
      key: 'room',
      icon: 'hotel',
      label: t('field.room'),
      value: to(value.room),
    });
  }

  return rows;
});

const languageSkills = useLanguageSkills();

// One step per level above none: none shows no step lit.
const LEVEL_STEPS = [1, 2, 3, 4];

const languages = computed<LanguageSkillEntry[]>(() =>
  registration.value ? languageSkills.entries(registration.value) : [],
);

const isBilingual = computed<boolean>(
  () => !!registration.value && languageSkills.bilingual(registration.value),
);

// All of them, also those in no list; archived ones only where something was
// entered, read-only.
const internalSections = computed<
  { title: string; template: CTableTemplate }[]
>(() => {
  const value = registration.value;
  if (!value) {
    return [];
  }
  const fields = internalFields.value ?? [];

  return [
    {
      title: gt('internalFields.title'),
      fields: fields.filter((field) => !field.archivedAt),
    },
    {
      title: gt('internalFields.archived'),
      fields: fields.filter(
        (field) => field.archivedAt && hasInternalValue(field, value),
      ),
    },
  ]
    .filter(({ fields }) => fields.length > 0)
    .map(({ title, fields }) => ({
      title,
      template: internalFieldsTemplate(fields),
    }));
});

const hasDetails = computed<boolean>(
  () =>
    personalRows.value.length > 0 ||
    internalSections.value.length > 0 ||
    languages.value.length > 0 ||
    !!emails.value?.length ||
    phoneNumbers.value.length > 0 ||
    hasAddress.value,
);

async function copy(value: string): Promise<void> {
  try {
    await copyToClipboard(value);
    quasar.notify({
      type: 'positive',
      message: t('notification.copied'),
      icon: 'assignment_turned_in',
    });
  } catch {
    quasar.notify({
      type: 'negative',
      message: t('notification.copyFailed'),
    });
  }
}

// Also when only the browser showed any: a flagged registration.
const proofRecords = computed(() => {
  const records = registration.value?.proofRecords ?? {};
  return Object.keys(records).length > 0 ||
    registration.value?.displayedProofRecords
    ? records
    : null;
});

// Heads the dialogs and the action sheet opened from here.
const fullName = computed<string>(() => {
  const { firstName, lastName } = registration.value?.computedData ?? {};
  return [firstName, lastName].filter(Boolean).join(' ');
});

function showProof(records: ProofRecords): void {
  quasar.dialog({
    component: RegistrationProofDialog,
    componentProps: {
      records,
      displayed: registration.value?.displayedProofRecords ?? null,
      eventId,
      files: registration.value?.proofFiles,
      name: fullName.value,
    },
  });
}

function showHistory(): void {
  if (!registration.value) {
    return;
  }

  quasar.dialog({
    component: RegistrationTimelineDialog,
    componentProps: {
      eventId,
      registrationId,
      createdAt: registration.value.createdAt,
      name: fullName.value,
    },
  });
}

function exportData(): void {
  // Failures are reported by the store's toast.
  void registrationsStore.exportData(registrationId).catch(() => undefined);
}

function showFormData(): void {
  if (!event.value || !registration.value) {
    return;
  }

  quasar.dialog({
    component: RegistrationFormViewDialog,
    componentProps: {
      event: event.value,
      data: registration.value.data,
      group: registration.value.group,
    },
  });
}
</script>

<i18n lang="yaml" locale="en">
overview: 'Overview'

section:
  personal: 'Personal'
  contact: 'Contact'
  address: 'Address'
  languages: 'Languages'

field:
  group: 'Group'
  dateOfBirth: 'Date of Birth'
  age: 'Age {age}'
  gender: 'Gender'
  role: 'Role'
  email: 'Email'
  phone: 'Phone'
  room: 'Room'
  bilingual: 'Bilingual'
  bilingualHint: 'Speaks at least two languages of the groups well'

gender:
  m: 'Male'
  f: 'Female'
  d: 'Diverse'

role:
  participant: 'Participant'
  counselor: 'Counselor'

action:
  close: 'Close'
  menu: 'More actions'
  review: 'Review'
  copy: 'Copy'
  showFormData: 'Show form data'
  exportData: 'Download data'
  exportDataCaption: 'GDPR'

history:
  title: 'History'
  caption: 'Status and emails'
  proof: 'Questions kept as proof'

notification:
  copied: 'Copied to clipboard'
  copyFailed: 'Copying failed'

empty: 'No details available for this registration'
</i18n>

<i18n lang="yaml" locale="de">
overview: 'Übersicht'

section:
  personal: 'Persönliches'
  contact: 'Kontakt'
  address: 'Adresse'
  languages: 'Sprachen'

field:
  group: 'Gruppe'
  dateOfBirth: 'Geburtsdatum'
  age: 'Alter {age}'
  gender: 'Geschlecht'
  role: 'Rolle'
  email: 'E-Mail'
  phone: 'Telefon'
  room: 'Zimmer'
  bilingual: 'Mehrsprachig'
  bilingualHint: 'Spricht mindestens zwei Sprachen der Gruppen gut'

gender:
  m: 'Männlich'
  f: 'Weiblich'
  d: 'Divers'

role:
  participant: 'Teilnehmer'
  counselor: 'Betreuer'

action:
  close: 'Schließen'
  menu: 'Weitere Aktionen'
  review: 'Prüfen'
  copy: 'Kopieren'
  showFormData: 'Formulardaten anzeigen'
  exportData: 'Daten herunterladen'
  exportDataCaption: 'DSGVO'

history:
  title: 'Verlauf'
  caption: 'Status und E-Mails'
  proof: 'Als Nachweis gespeicherte Fragen'

notification:
  copied: 'In die Zwischenablage kopiert'
  copyFailed: 'Kopieren fehlgeschlagen'

empty: 'Für diese Anmeldung sind keine Details verfügbar'
</i18n>

<i18n lang="yaml" locale="fr">
overview: 'Aperçu'

section:
  personal: 'Informations personnelles'
  contact: 'Contact'
  address: 'Adresse'
  languages: 'Langues'

field:
  group: 'Groupe'
  dateOfBirth: 'Date de naissance'
  age: 'Âge {age}'
  gender: 'Genre'
  role: 'Rôle'
  email: 'E-mail'
  phone: 'Téléphone'
  room: 'Chambre'
  bilingual: 'Bilingue'
  bilingualHint: 'Parle bien au moins deux langues des groupes'

gender:
  m: 'Masculin'
  f: 'Féminin'
  d: 'Divers'

role:
  participant: 'Participant'
  counselor: 'Conseiller'

action:
  close: 'Fermer'
  menu: 'Plus d’actions'
  review: 'Vérifier'
  copy: 'Copier'
  showFormData: 'Afficher les données du formulaire'
  exportData: 'Télécharger les données'
  exportDataCaption: 'RGPD'

history:
  title: 'Historique'
  caption: 'Statut et e-mails'
  proof: 'Questions conservées comme preuve'

notification:
  copied: 'Copié dans le presse-papiers'
  copyFailed: 'Échec de la copie'

empty: 'Aucun détail disponible pour cette inscription'
</i18n>

<i18n lang="yaml" locale="pl">
overview: 'Przegląd'

section:
  personal: 'Dane osobowe'
  contact: 'Kontakt'
  address: 'Adres'
  languages: 'Języki'

field:
  group: 'Grupa'
  dateOfBirth: 'Data urodzenia'
  age: 'Wiek {age}'
  gender: 'Płeć'
  role: 'Rola'
  email: 'E-mail'
  phone: 'Telefon'
  room: 'Pokój'
  bilingual: 'Dwujęzyczność'
  bilingualHint: 'Dobrze mówi co najmniej dwoma językami grup'

gender:
  m: 'Mężczyzna'
  f: 'Kobieta'
  d: 'Inna'

role:
  participant: 'Uczestnik'
  counselor: 'Opiekun'

action:
  close: 'Zamknij'
  menu: 'Więcej działań'
  review: 'Sprawdź'
  copy: 'Kopiuj'
  showFormData: 'Pokaż dane formularza'
  exportData: 'Pobierz dane'
  exportDataCaption: 'RODO'

history:
  title: 'Historia'
  caption: 'Status i e-maile'
  proof: 'Pytania zachowane jako dowód'

notification:
  copied: 'Skopiowano do schowka'
  copyFailed: 'Kopiowanie nie powiodło się'

empty: 'Brak szczegółów dla tego zgłoszenia'
</i18n>

<i18n lang="yaml" locale="cs">
overview: 'Přehled'

section:
  personal: 'Osobní údaje'
  contact: 'Kontakt'
  address: 'Adresa'
  languages: 'Jazyky'

field:
  group: 'Skupina'
  dateOfBirth: 'Datum narození'
  age: 'Věk {age}'
  gender: 'Pohlaví'
  role: 'Role'
  email: 'E-mail'
  phone: 'Telefon'
  room: 'Pokoj'
  bilingual: 'Dvojjazyčnost'
  bilingualHint: 'Dobře mluví alespoň dvěma jazyky skupin'

gender:
  m: 'Muž'
  f: 'Žena'
  d: 'Jiné'

role:
  participant: 'Účastník'
  counselor: 'Pečovatel'

action:
  close: 'Zavřít'
  menu: 'Další akce'
  review: 'Zkontrolovat'
  copy: 'Kopírovat'
  showFormData: 'Zobrazit data formuláře'
  exportData: 'Stáhnout údaje'
  exportDataCaption: 'GDPR'

history:
  title: 'Historie'
  caption: 'Stav a e-maily'
  proof: 'Otázky uložené jako doklad'

notification:
  copied: 'Zkopírováno do schránky'
  copyFailed: 'Kopírování se nezdařilo'

empty: 'Pro tuto registraci nejsou k dispozici žádné podrobnosti'
</i18n>

<style scoped>
/* As tall as the view needs, below the dialog's fixed top. The sheet sets
   its own height. */
.details-card {
  max-height: calc(100vh - 96px);
  background: var(--md3-surface-container-low);
  overflow: hidden;
}

.header-btn {
  color: var(--md3-on-surface-variant);
}

/* Scrolls sideways rather than wrapping into several rows. */
.template-chips {
  flex: 0 0 auto;
  margin: 0 20px 8px;
}

.chip-row {
  gap: 8px;
}

/* Only the body scrolls. Sized by its own width, so the layout follows the
   dialog rather than the viewport. */
.details-body {
  min-height: 0;
  padding: 8px 20px 20px;
  container-type: inline-size;
}

/* `dense` lets contact fill the row beside the fee though it comes later. */
.details-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-auto-flow: row dense;
  align-items: start;
  gap: 20px;
}

/* The body brings the padding. */
.details-grid .internal-card {
  padding: 0;
}

.side-column {
  display: contents;
}

.history-link {
  order: 1;
}

/* Short facts as tiles: two per row, an odd last one takes the full row. */
.fact-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.fact:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}

/* Wide: the facts in one row of equal tiles; contact beside a fixed-width fee. */
@container (min-width: 640px) {
  .fact-grid {
    grid-template-columns: none;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
  }

  .fact:last-child:nth-child(odd) {
    grid-column: auto;
  }

  .details-grid:has(> .area-side) {
    grid-template-columns: minmax(0, 1fr) 320px;
  }

  .details-grid .area-wide {
    grid-column: 1 / -1;
  }

  .details-grid:has(> .area-side) .area-main {
    grid-column: 1;
  }

  .side-column {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .history-link {
    order: 0;
  }

  .details-grid .area-side {
    grid-column: 2;
  }
}

/* The sheet draws the surface and sets the height. */
.details-card--sheet {
  width: 100%;
  height: 100%;
  max-height: none;
  background: transparent;
}

.details-card--sheet :deep(.dialog-header) {
  padding-top: 0;
}

.details-card--sheet .details-body {
  padding: 8px 16px calc(16px + env(safe-area-inset-bottom));
}

.section-title {
  padding: 0 4px 8px;
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--md3-primary);
}

.fact {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
  padding: 12px 14px;
  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface);
}

.fact-label {
  max-width: 100%;
  font-size: 0.75rem;
  line-height: 1rem;
  letter-spacing: 0.02em;
  color: var(--md3-on-surface-variant);
}

.fact-icon {
  color: var(--md3-primary);
}

.fact-value {
  max-width: 100%;
  font-size: 1rem;
  font-weight: 500;
  line-height: 1.5rem;
  overflow-wrap: anywhere;
}

/* MD3 Expressive segmented list: rows are separate tiles with a small gap,
   and only the group's outer corners are fully rounded. */
.segmented-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.segment {
  min-height: 64px;
  padding: 10px 12px 10px 16px;
  background: var(--md3-surface-container-high);
  border-radius: 4px;
  color: var(--md3-on-surface);
}

.segment:first-child {
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
}

.segment:last-child {
  border-bottom-left-radius: 16px;
  border-bottom-right-radius: 16px;
}

.segment :deep(.q-item__section--avatar) {
  min-width: 0;
  padding-right: 16px;
}

.row-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--md3-secondary-container);
  color: var(--md3-on-secondary-container);
}

.row-label {
  font-size: 0.75rem;
  line-height: 1rem;
  letter-spacing: 0.02em;
  color: var(--md3-on-surface-variant);
}

.row-value {
  margin-top: 2px;
  font-size: 1rem;
  line-height: 1.5rem;
  color: var(--md3-on-surface);
}

.row-badge {
  display: inline-block;
  padding: 2px 10px;
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1.125rem;
  white-space: nowrap;
  background: var(--md3-tertiary-container);
  color: var(--md3-on-tertiary-container);
}

.main-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.section-note {
  font-weight: 400;
  color: var(--md3-on-surface-variant);
  cursor: default;
}

/* One line per language: denser than the contact rows. */
.language-row {
  gap: 12px;
  min-height: 40px;
  padding: 8px 16px;
  background: var(--md3-surface-container-high);
  border-radius: 4px;
  font-size: 0.875rem;
  color: var(--md3-on-surface);
}

.language-row:first-child {
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
}

.language-row:last-child {
  border-bottom-left-radius: 16px;
  border-bottom-right-radius: 16px;
}

.language-level {
  color: var(--md3-on-surface-variant);
  white-space: nowrap;
}

.level-meter {
  gap: 4px;
}

.level-step {
  width: 8px;
  height: 8px;
  background: var(--md3-outline-variant);
}

.level-step--on {
  background: var(--md3-primary);
}

.row-value--link {
  color: var(--md3-primary);
}

.row-action {
  color: var(--md3-on-surface-variant);
}

.empty-state {
  color: var(--md3-on-surface-variant);
}
</style>
