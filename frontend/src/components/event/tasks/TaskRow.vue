<template>
  <q-item
    class="task-row rounded-lg"
    clickable
  >
    <q-item-section
      avatar
      class="task-checkbox"
    >
      <task-status-toggle
        :completed="task.completed"
        :disable="!canUpdate"
        @toggle="emit('toggle')"
      />
    </q-item-section>

    <q-item-section
      class="task-main cursor-pointer"
      @click="emit('open')"
    >
      <q-item-label class="task-heading">
        <span
          class="task-title ellipsis"
          :class="{ 'task-title--done': task.completed }"
        >
          {{ task.title }}
        </span>
        <span
          v-if="progress"
          class="checklist-progress row items-center no-wrap"
          :class="{
            'checklist-progress--done': progress.done === progress.total,
          }"
        >
          <q-icon
            name="checklist"
            size="14px"
          />
          {{ progress.done }}/{{ progress.total }}
        </span>
        <q-icon
          v-else-if="task.notes"
          name="notes"
          size="16px"
          class="notes-icon"
        />
      </q-item-label>

      <q-item-label
        caption
        class="task-meta"
      >
        <span
          class="meta-pill"
          :class="dueClass"
        >
          <q-icon
            name="event"
            size="14px"
          />
          {{
            task.dueDate
              ? d(parseLocalDate(task.dueDate), 'date')
              : t('noDueDate')
          }}
        </span>
        <span
          class="meta-pill"
          :class="{ 'meta-pill--mine': mine }"
        >
          <q-icon
            :name="task.assigneeId ? 'person' : 'person_off'"
            size="14px"
          />
          {{ assigneeLabel }}
        </span>
      </q-item-label>
    </q-item-section>

    <q-item-section
      v-if="canDelete"
      side
      class="task-actions"
    >
      <q-btn
        :aria-label="t('action.menu')"
        icon="more_vert"
        flat
        round
        size="sm"
      >
        <q-menu>
          <q-list style="min-width: 180px">
            <q-item
              clickable
              v-close-popup
              class="text-negative"
              @click="emit('delete')"
            >
              <q-item-section avatar>
                <q-icon
                  name="delete"
                  size="sm"
                />
              </q-item-section>
              <q-item-section>
                {{ t('action.delete') }}
              </q-item-section>
            </q-item>
          </q-list>
        </q-menu>
      </q-btn>
    </q-item-section>
  </q-item>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import { computed } from 'vue';
import type { Task } from '@inscriva/common/entities';
import { taskPhaseOf } from '@/utils/taskPhase';
import { parseLocalDate } from '@/utils/date';
import { checklistProgress } from '@/utils/taskNotes';
import TaskStatusToggle from '@/components/event/tasks/TaskStatusToggle.vue';

const { t, d } = useI18n();

const props = defineProps<{
  task: Task;
  mine: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  assigneeLabel: string;
}>();

const emit = defineEmits<{
  toggle: [];
  open: [];
  delete: [];
}>();

const progress = computed(() => checklistProgress(props.task.notes));

const dueClass = computed<string>(() => {
  return `meta-pill--${taskPhaseOf(props.task)}`;
});
</script>

<style scoped>
.task-row {
  padding: 12px 8px 12px 12px;
  min-height: 72px;
}

.task-checkbox {
  min-width: 0;
  padding-right: 12px;
}

.task-main {
  min-width: 0;
}

.task-heading {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.task-title {
  min-width: 0;
  font-size: 16px;
  font-weight: 500;
  line-height: 24px;
  text-decoration: line-through;
  text-decoration-color: transparent;
  transition:
    color 200ms ease,
    text-decoration-color 200ms ease;
}

.task-title--done {
  color: var(--md3-on-surface-variant);
  text-decoration-color: currentColor;
}

@media (prefers-reduced-motion: reduce) {
  .task-title {
    transition: none;
  }
}

.notes-icon {
  flex: 0 0 auto;
  color: var(--md3-on-surface-variant);
}

.checklist-progress {
  flex: 0 0 auto;
  gap: 2px;
  padding: 0 6px;
  border-radius: 6px;
  background: var(--md3-surface-container-highest);
  color: var(--md3-on-surface-variant);
  font-size: 12px;
  font-weight: 500;
}

.checklist-progress--done {
  background: var(--md3-primary-container);
  color: var(--md3-on-primary-container);
}

/* Small pills: neutral by default, filled only when they need attention. */
.task-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
}

.meta-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--md3-surface-container-highest);
  color: var(--md3-on-surface-variant);
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
}

.meta-pill--overdue {
  background: var(--md3-error-container);
  color: var(--md3-on-error-container);
}

.meta-pill--dueSoon {
  background: var(--md3-warning-container);
  color: var(--md3-on-warning-container);
}

.meta-pill--mine {
  background: var(--md3-primary-container);
  color: var(--md3-on-primary-container);
}

.task-actions {
  color: var(--md3-on-surface-variant);
}
</style>

<i18n lang="yaml" locale="en">
noDueDate: 'No due date'
action:
  menu: 'Actions'
  delete: 'Delete'
</i18n>

<i18n lang="yaml" locale="de">
noDueDate: 'Kein Fälligkeitsdatum'
action:
  menu: 'Aktionen'
  delete: 'Löschen'
</i18n>

<i18n lang="yaml" locale="fr">
noDueDate: "Pas d'échéance"
action:
  menu: 'Actions'
  delete: 'Supprimer'
</i18n>

<i18n lang="yaml" locale="pl">
noDueDate: 'Brak terminu'
action:
  menu: 'Akcje'
  delete: 'Usuń'
</i18n>

<i18n lang="yaml" locale="cs">
noDueDate: 'Bez termínu'
action:
  menu: 'Akce'
  delete: 'Smazat'
</i18n>
