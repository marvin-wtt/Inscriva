<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('finance.settings.title')"
      icon="settings"
      @submit="save"
      @cancel="onDialogCancel"
    >
      <div class="column no-wrap q-gutter-y-md">
        <q-item
          tag="label"
          class="q-px-none"
        >
          <q-item-section>
            <q-item-label>
              {{ t('finance.settings.flagMissingCategories') }}
            </q-item-label>
            <q-item-label caption>
              {{ t('finance.settings.flagMissingCategoriesHint') }}
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-toggle
              v-model="flagMissingCategories"
              data-test="finance-flag-categories"
            />
          </q-item-section>
        </q-item>

        <q-item
          tag="label"
          class="q-px-none"
        >
          <q-item-section>
            <q-item-label>
              {{ t('finance.lock.title') }}
            </q-item-label>
            <q-item-label caption>
              {{ t('finance.lock.hint') }}
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-toggle
              v-model="locked"
              data-test="finance-lock"
            />
          </q-item-section>
        </q-item>

        <q-separator />

        <div class="text-subtitle2">
          {{ t('finance.settings.numbering') }}
        </div>
        <p class="text-body2 text-on-surface-variant q-mb-none">
          {{ t('finance.settings.numberingHint') }}
        </p>
        <div class="row q-col-gutter-sm">
          <div
            v-for="sequence in SEQUENCES"
            :key="sequence.field"
            class="col-12 col-sm-4"
          >
            <q-input
              v-model="prefixes[sequence.field]"
              :label="t(`finance.settings.${sequence.label}`)"
              :disable="isFixed(sequence)"
              :hint="
                isFixed(sequence)
                  ? t(`finance.settings.${sequence.fixed}`)
                  : undefined
              "
              :rules="[
                (val: string) =>
                  /^[\p{L}\p{N}-]{0,8}$/u.test(val) ||
                  t('finance.validation.prefix'),
              ]"
              maxlength="8"
              outlined
              rounded
              dense
              hide-bottom-space
              :data-test="sequence.test"
            >
              <template #append>
                <q-icon
                  v-if="isFixed(sequence)"
                  name="lock"
                  size="xs"
                />
                <span
                  v-else
                  class="text-body2 text-on-surface-variant"
                >
                  {{
                    t('finance.settings.example', {
                      label: `${prefixes[sequence.field]}1`,
                    })
                  }}
                </span>
              </template>
            </q-input>
          </div>
        </div>
      </div>

      <template #actions>
        <m-btn
          :label="t('finance.action.cancel')"
          text
          @click="onDialogCancel"
        />
        <m-btn
          :label="t('finance.action.save')"
          :loading="saving"
          color="primary"
          type="submit"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { reactive, ref } from 'vue';
import type { FinanceSettingsUpdateData } from '@inscriva/common/entities';
import { storeToRefs } from 'pinia';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import { useFinanceStore } from '@/stores/finance-store';

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

const { t } = useI18n();
const financeStore = useFinanceStore();
const { settings, display } = storeToRefs(financeStore);

type PrefixField = keyof FinanceSettingsUpdateData & `${string}NumberPrefix`;

const SEQUENCES = [
  {
    field: 'payoutNumberPrefix',
    label: 'payoutPrefix',
    fixed: 'payoutPrefixFixed',
    test: 'finance-prefix',
  },
  {
    field: 'incomeNumberPrefix',
    label: 'incomePrefix',
    fixed: 'incomePrefixFixed',
    test: 'finance-income-prefix',
  },
  {
    field: 'transferNumberPrefix',
    label: 'transferPrefix',
    fixed: 'transferPrefixFixed',
    test: 'finance-transfer-prefix',
  },
] as const satisfies {
  field: PrefixField;
  label: string;
  fixed: string;
  test: string;
}[];

const prefixes = reactive<Record<PrefixField, string>>({
  payoutNumberPrefix: settings.value?.payoutNumberPrefix ?? 'P',
  incomeNumberPrefix: settings.value?.incomeNumberPrefix ?? 'I',
  transferNumberPrefix: settings.value?.transferNumberPrefix ?? 'T',
});

/** Fixed once the first record of its kind exists. */
function isFixed({ field }: { field: PrefixField }): boolean {
  return settings.value?.[`${field}Locked`] ?? false;
}

const flagMissingCategories = ref(display.value.flagMissingCategories);
const locked = ref(!!settings.value?.lockedAt);
const saving = ref(false);

async function save() {
  saving.value = true;
  try {
    // Saved by the shared event setting as soon as it changes.
    display.value.flagMissingCategories = flagMissingCategories.value;
    const changes: FinanceSettingsUpdateData = {
      ...Object.fromEntries(
        SEQUENCES.filter(
          (sequence) =>
            !isFixed(sequence) &&
            prefixes[sequence.field] !== settings.value?.[sequence.field],
        ).map(({ field }) => [field, prefixes[field]]),
      ),
      ...(locked.value !== !!settings.value?.lockedAt
        ? { locked: locked.value }
        : {}),
    };
    if (Object.keys(changes).length > 0) {
      await financeStore.updateSettings(changes);
    }
    onDialogOK();
  } catch {
    // Reported by the store.
  } finally {
    saving.value = false;
  }
}
</script>
