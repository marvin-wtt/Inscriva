<template>
  <responsive-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('internalFields.title')"
      icon="fact_check"
      :width="560"
      no-form
      @cancel="onDialogCancel"
    >
      <div class="column no-wrap q-gutter-y-md">
        <div class="text-body2 text-on-surface-variant">
          {{ t('internalFields.subtitle') }}
          <a
            :href="docsUrl('events/internal-fields')"
            target="_blank"
            rel="noopener"
            class="text-primary"
            >{{ t('internalFields.learnMore') }}</a
          >
          <div
            v-if="active.length === 0"
            class="q-mt-xs"
          >
            {{ t('internalFields.examples') }}
          </div>
        </div>

        <q-banner
          v-if="review.isPending"
          rounded
          class="review-note"
          data-test="internal-fields-review"
        >
          <template #avatar>
            <q-icon name="health_and_safety" />
          </template>
          {{ t('internalFields.review.text') }}
          <template #action>
            <m-btn
              :label="t('internalFields.review.done')"
              text
              @click="review.complete()"
            />
          </template>
        </q-banner>

        <q-list
          v-if="active.length > 0"
          separator
        >
          <q-item
            v-for="field in active"
            :key="field.id"
            class="q-px-none"
            :data-test="`internal-field-${field.key}`"
          >
            <q-item-section avatar>
              <q-icon :name="INTERNAL_FIELD_TYPE_INFO[field.type].icon" />
            </q-item-section>
            <q-item-section>
              <q-item-label>{{ to(field.label) }}</q-item-label>
              <q-item-label caption>{{ caption(field) }}</q-item-label>
            </q-item-section>
            <q-item-section side>
              <responsive-menu
                :items="actionsFor(field)"
                :label="t('internalFields.more')"
                :title="to(field.label)"
                size="sm"
              />
            </q-item-section>
          </q-item>
        </q-list>

        <m-btn
          :label="t('internalFields.new')"
          icon="add"
          color="primary"
          :text="active.length > 0"
          class="self-start"
          data-test="internal-field-new"
          @click="create"
        />

        <q-expansion-item
          v-if="archived.length > 0"
          :label="t('internalFields.showArchived', { count: archived.length })"
          header-class="q-px-none text-on-surface-variant"
          data-test="internal-fields-archived"
        >
          <q-list separator>
            <q-item
              v-for="field in archived"
              :key="field.id"
              class="q-px-none"
            >
              <q-item-section class="text-on-surface-variant">
                <q-item-label>{{ to(field.label) }}</q-item-label>
                <q-item-label caption>{{ caption(field) }}</q-item-label>
              </q-item-section>
              <q-item-section side>
                <responsive-menu
                  :items="archivedActionsFor(field)"
                  :label="t('internalFields.more')"
                  :title="to(field.label)"
                  size="sm"
                />
              </q-item-section>
            </q-item>
          </q-list>
        </q-expansion-item>
      </div>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent, useQuasar } from 'quasar';
import type {
  EventDetails,
  InternalField,
  InternalFieldCreateData,
} from '@inscriva/common/entities';
import ConfirmDialog from '@/components/common/dialogs/ConfirmDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import ResponsiveMenu, {
  type ResponsiveMenuItem,
} from '@/components/common/ResponsiveMenu.vue';
import InternalFieldEditDialog from '@/components/event/internalFields/InternalFieldEditDialog.vue';
import { INTERNAL_FIELD_TYPE_INFO } from '@/components/event/internalFields/internalFieldTypes';
import {
  type InternalFieldUsage,
  useInternalFieldUsage,
} from '@/composables/internalFieldUsage';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { usePermissions } from '@/composables/permissions';
import { useInternalFieldReviewStore } from '@/stores/internal-field-review-store';
import { useInternalFieldStore } from '@/stores/internal-field-store';
import { useRegistrationsStore } from '@/stores/registration-store';
import { docsUrl } from '@/utils/docsUrl';

const { event } = defineProps<{
  event: EventDetails;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { t } = useI18n({ useScope: 'global' });
const { to } = useObjectTranslation();
const { can } = usePermissions();
const quasar = useQuasar();
const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent();

const fieldStore = useInternalFieldStore();
const { data: fields } = storeToRefs(fieldStore);
const { data: registrations } = storeToRefs(useRegistrationsStore());
const review = useInternalFieldReviewStore();
const usageOf = useInternalFieldUsage();

const active = computed(() =>
  (fields.value ?? []).filter((field) => !field.archivedAt),
);
const archived = computed(() =>
  (fields.value ?? []).filter((field) => field.archivedAt),
);

// Its values go with it, so deleting takes the right to change those too.
const canDelete = computed(() => can('event.registrations.edit'));

function caption(field: InternalField): string {
  return [
    t(`internalFields.type.${field.type}`),
    ...(field.privacyCategory ? [t('internalFields.sensitive')] : []),
  ].join(' · ');
}

function actionsFor(field: InternalField): ResponsiveMenuItem[] {
  // Keeping is the way out for a field in use, deleting for a typo.
  const deletable = canDelete.value && usageOf(field).values === 0;

  return [
    {
      icon: 'edit',
      label: t('internalFields.action.edit'),
      onClick: () => edit(field),
    },
    {
      icon: 'archive',
      label: t('internalFields.action.archive'),
      hidden: deletable,
      onClick: () => archive(field),
    },
    {
      icon: 'delete',
      label: t('internalFields.action.delete'),
      color: 'negative',
      hidden: !deletable,
      onClick: () => remove(field),
    },
  ];
}

function archivedActionsFor(field: InternalField): ResponsiveMenuItem[] {
  return [
    {
      icon: 'unarchive',
      label: t('internalFields.action.restore'),
      onClick: () => update(field, { archived: false }),
    },
    {
      icon: 'delete_forever',
      label: t('internalFields.action.deleteForGood'),
      color: 'negative',
      hidden: !canDelete.value,
      onClick: () => remove(field),
    },
  ];
}

// Failures are reported by the store and leave everything as it was.
function update(
  field: InternalField,
  data: Parameters<typeof fieldStore.updateEntry>[1],
) {
  fieldStore.updateEntry(field.id, data).catch(() => undefined);
}

function create() {
  quasar
    .dialog({
      component: InternalFieldEditDialog,
      componentProps: {
        event,
        hasRegistrations: !!registrations.value?.length,
      },
    })
    .onOk((data: InternalFieldCreateData) => {
      fieldStore.createEntry(data).catch(() => undefined);
    });
}

function edit(field: InternalField) {
  const { values, options } = usageOf(field);

  quasar
    .dialog({
      component: InternalFieldEditDialog,
      componentProps: {
        event,
        field,
        used: values > 0,
        usedOptions: options,
        hasRegistrations: !!registrations.value?.length,
      },
    })
    .onOk((data: InternalFieldCreateData) => update(field, data));
}

function archive(field: InternalField) {
  confirm(field, 'archive', usageOf(field)).onOk(() =>
    update(field, { archived: true }),
  );
}

function remove(field: InternalField) {
  confirm(field, 'remove', usageOf(field)).onOk(() => {
    fieldStore.deleteEntry(field.id).catch(() => undefined);
  });
}

/** Asks first, naming what is affected. */
function confirm(
  field: InternalField,
  action: 'archive' | 'remove',
  { lists, values }: InternalFieldUsage,
) {
  const names = lists.map((template) => to(template.title)).join(', ');
  const key = `internalFields.${action}`;
  const sentences = [
    ...(lists.length > 0
      ? [t(`${key}.lists`, { count: lists.length, lists: names }, lists.length)]
      : []),
    ...(values > 0
      ? [
          t(
            action === 'archive' ? `${key}.kept` : `${key}.values`,
            { count: values },
            values,
          ),
        ]
      : []),
    ...(action === 'remove' ? [t('internalFields.remove.undo')] : []),
  ];

  return quasar.dialog({
    component: ConfirmDialog,
    componentProps: {
      title: t(`${key}.title`, { name: to(field.label) }),
      message: sentences.join(' '),
      okLabel: t(
        action === 'archive'
          ? 'internalFields.action.archive'
          : 'internalFields.action.delete',
      ),
      color: action === 'archive' ? 'primary' : 'negative',
    },
  });
}
</script>

<style scoped>
.review-note {
  background: var(--md3-tertiary-container);
  color: var(--md3-on-tertiary-container);
}
</style>
