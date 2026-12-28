<template>
  <responsive-dialog
    ref="dialogRef"
    persistent
    @hide="onDialogHide"
  >
    <dialog-card
      :title="
        t(
          field
            ? 'internalFields.form.editTitle'
            : 'internalFields.form.newTitle',
        )
      "
      :width="520"
      @submit="submit"
      @cancel="onDialogCancel"
    >
      <div class="column no-wrap q-gutter-y-md">
        <translated-input
          v-model="label"
          :label="t('internalFields.form.name')"
          :locales="event.locales"
          :rules="[
            (value: unknown) =>
              !!value || t('internalFields.form.nameRequired'),
          ]"
          default-untranslated
          autofocus
          hide-bottom-space
          outlined
          rounded
          data-test="internal-field-name"
        />

        <caption-select
          v-model="type"
          :label="t('internalFields.form.type')"
          :options="typeOptions"
          :disable="used"
          :hint="used ? t('internalFields.form.typeLocked') : undefined"
          hide-bottom-space
          outlined
          rounded
          data-test="internal-field-type"
        >
          <template #prepend>
            <q-icon :name="INTERNAL_FIELD_TYPE_INFO[type].icon" />
          </template>
        </caption-select>

        <div
          v-if="type === 'CHOICE'"
          class="column no-wrap q-gutter-y-sm"
        >
          <div class="text-subtitle2">
            {{ t('internalFields.form.options') }}
          </div>
          <div
            v-for="(option, index) in options"
            :key="option.id"
            class="row no-wrap items-start q-gutter-x-xs"
          >
            <translated-input
              v-model="option.label"
              class="col"
              :label="t('internalFields.form.option', { number: index + 1 })"
              :locales="event.locales"
              :rules="[
                (value: unknown) =>
                  !!value || t('internalFields.form.optionRequired'),
              ]"
              :hint="
                isUsed(option) ? t('internalFields.form.optionUsed') : undefined
              "
              default-untranslated
              hide-bottom-space
              dense
              outlined
              rounded
              :data-test="`internal-field-option-${index}`"
            />
            <m-btn
              icon="close"
              text
              round
              :aria-label="t('internalFields.form.removeOption')"
              :disable="options.length === 1 || isUsed(option)"
              @click="options.splice(index, 1)"
            />
          </div>
          <m-btn
            :label="t('internalFields.form.addOption')"
            icon="add"
            text
            class="self-start"
            data-test="internal-field-add-option"
            @click="addOption"
          />
        </div>

        <div>
          <q-item
            tag="label"
            class="q-px-none"
          >
            <q-item-section avatar>
              <q-checkbox
                v-model="sensitive"
                dense
                data-test="internal-field-sensitive"
              />
            </q-item-section>
            <q-item-section>
              <q-item-label>
                {{ t('internalFields.form.sensitive') }}
              </q-item-label>
              <q-item-label caption>
                {{ t('internalFields.form.sensitiveHint') }}
              </q-item-label>
            </q-item-section>
          </q-item>

          <template v-if="sensitive">
            <q-select
              v-model="category"
              :label="t('internalFields.form.category')"
              :options="categoryOptions"
              :rules="[
                (value: unknown) =>
                  !!value || t('internalFields.form.categoryRequired'),
              ]"
              :hint="t('internalFields.form.consequence')"
              emit-value
              map-options
              hide-bottom-space
              outlined
              rounded
              data-test="internal-field-category"
            />
            <q-banner
              v-if="undeclared"
              rounded
              class="notice-warning q-mt-sm"
              data-test="internal-field-undeclared"
            >
              <template #avatar>
                <q-icon name="gpp_maybe" />
              </template>
              <div>{{ t('internalFields.form.undeclared') }}</div>
              <div
                v-if="hasRegistrations"
                class="q-mt-xs"
              >
                {{ t('internalFields.form.undeclaredExisting') }}
              </div>
              <template #action>
                <m-btn
                  :label="t('internalFields.action.privacy')"
                  :to="{ name: 'management.event.settings.privacy' }"
                  target="_blank"
                  text
                />
              </template>
            </q-banner>
          </template>
          <div
            v-else-if="type === 'TEXT'"
            class="text-caption text-on-surface-variant"
          >
            {{ t('internalFields.form.textHint') }}
          </div>
        </div>

        <q-expansion-item
          v-if="field"
          :label="t('internalFields.form.advanced')"
          dense
          header-class="q-px-none"
        >
          <q-input
            :model-value="expressionName"
            :label="t('internalFields.form.key')"
            class="q-mt-sm"
            readonly
            outlined
            rounded
          >
            <template #append>
              <m-btn
                icon="content_copy"
                text
                round
                :aria-label="t('internalFields.form.copy')"
                @click="copyName"
              />
            </template>
          </q-input>
        </q-expansion-item>
      </div>

      <template #actions>
        <m-btn
          :label="t('internalFields.action.cancel')"
          text
          @click="onDialogCancel"
        />
        <m-btn
          type="submit"
          :label="
            t(
              field
                ? 'internalFields.action.save'
                : 'internalFields.action.add',
            )
          "
          color="primary"
          data-test="internal-field-submit"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  copyToClipboard,
  type QSelectOption,
  useDialogPluginComponent,
  useQuasar,
} from 'quasar';
import {
  INTERNAL_FIELD_TYPES,
  type EventDetails,
  type InternalField,
  type InternalFieldCreateData,
  type InternalFieldType,
  type Translatable,
} from '@inscriva/common/entities';
import {
  formPrivacyIssues,
  internalFieldPath,
  internalFieldsForm,
} from '@inscriva/common/form';
import {
  SPECIAL_CATEGORY_DATA_KEYS,
  type PublishedPrivacyNotice,
  type SpecialCategoryDataKey,
} from '@inscriva/common/privacy';
import ConfirmDialog from '@/components/common/dialogs/ConfirmDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import CaptionSelect, {
  type CaptionSelectOption,
} from '@/components/common/inputs/CaptionSelect.vue';
import TranslatedInput from '@/components/common/inputs/TranslatedInput.vue';
import { INTERNAL_FIELD_TYPE_INFO } from '@/components/event/internalFields/internalFieldTypes';
import { usePrivacyNoticeService } from '@/services/PrivacyNoticeService';

/** Creates or edits a field. It returns the data and saves nothing itself. */
const {
  event,
  field,
  usedOptions = [],
  used = false,
  hasRegistrations = false,
} = defineProps<{
  event: EventDetails;
  /** The field to edit; none for a new one. */
  field?: InternalField | undefined;
  /** Whether registrations hold values, which fixes the type. */
  used?: boolean;
  /** The options they hold. */
  usedOptions?: string[];
  hasRegistrations?: boolean;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { t } = useI18n({ useScope: 'global' });
const quasar = useQuasar();
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const { fetchEventNotice } = usePrivacyNoticeService();

interface OptionDraft {
  // For the list's keys: a new option has no value yet.
  id: number;
  value?: string;
  label: Translatable | null;
}

let nextOptionId = 0;
const label = ref<Translatable | null>(field?.label ?? null);
const type = ref<InternalFieldType>(field?.type ?? 'CHECKBOX');
const options = ref<OptionDraft[]>(
  (field?.options ?? []).map((option) => ({ id: nextOptionId++, ...option })),
);
const category = ref<SpecialCategoryDataKey | null>(
  field?.privacyCategory ?? null,
);
const sensitive = ref<boolean>(category.value !== null);

watch(
  type,
  (value) => {
    if (value === 'CHOICE' && options.value.length === 0) {
      addOption();
      addOption();
    }
  },
  { immediate: true },
);

function addOption() {
  options.value.push({ id: nextOptionId++, label: null });
}

function isUsed(option: OptionDraft): boolean {
  return option.value !== undefined && usedOptions.includes(option.value);
}

const typeOptions = computed<CaptionSelectOption<InternalFieldType>[]>(() =>
  INTERNAL_FIELD_TYPES.map((value) => ({
    label: t(`internalFields.type.${value}`),
    caption: t(`internalFields.typeHint.${value}`),
    value,
  })),
);

const categoryOptions = computed<QSelectOption[]>(() =>
  SPECIAL_CATEGORY_DATA_KEYS.map((key) => ({
    label: t(`privacy.dataCategory.${key}`),
    value: key,
  })),
);

const expressionName = computed<string>(() =>
  field ? `{${internalFieldPath(field)}}` : '',
);

function copyName() {
  void copyToClipboard(expressionName.value).then(() => {
    quasar.notify({
      type: 'positive',
      message: t('internalFields.form.copied'),
    });
  });
}

// Undefined while loading or when the lookup failed: then nothing is claimed.
const notice = ref<PublishedPrivacyNotice>();
watch(
  sensitive,
  async (value) => {
    if (!value || notice.value) {
      return;
    }
    try {
      notice.value = await fetchEventNotice(event.id);
    } catch {
      // A hint, not a gate.
    }
  },
  { immediate: true },
);

const undeclared = computed<boolean>(() => {
  if (!notice.value || !category.value) {
    return false;
  }
  const draft = {
    key: 'draft',
    label: {},
    type: type.value,
    options: null,
    privacyCategory: category.value,
  };

  return (
    formPrivacyIssues(internalFieldsForm([draft]), notice.value.notice)
      .undeclared.length > 0
  );
});

function submit() {
  if (!label.value) {
    return;
  }
  const result: InternalFieldCreateData = {
    label: label.value,
    type: type.value,
    options:
      type.value === 'CHOICE'
        ? options.value.flatMap(({ value, label }) =>
            label ? [{ ...(value === undefined ? {} : { value }), label }] : [],
          )
        : null,
    privacyCategory: sensitive.value ? category.value : null,
  };

  // What is entered already would lose its protection.
  if (used && field?.privacyCategory && !sensitive.value) {
    quasar
      .dialog({
        component: ConfirmDialog,
        componentProps: {
          title: t('internalFields.untag.title'),
          message: t('internalFields.untag.message'),
          okLabel: t('internalFields.untag.ok'),
          color: 'negative',
        },
      })
      .onOk(() => onDialogOK(result));
    return;
  }

  onDialogOK(result);
}
</script>

<style scoped>
.notice-warning {
  background: var(--md3-warning-container);
  color: var(--md3-on-warning-container);
}
</style>
