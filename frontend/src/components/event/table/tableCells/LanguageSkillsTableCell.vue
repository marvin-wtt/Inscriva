<template>
  <div
    v-if="skills.length > 0"
    class="lang-cell"
    :class="{ 'lang-cell--dense': cellProps.dense }"
  >
    <div
      v-for="skill in skills"
      :key="skill.language"
      class="lang-cell__item"
    >
      <span class="lang-cell__code">{{ skill.language.toUpperCase() }}</span>
      <span
        class="lang-cell__meter"
        role="img"
        :aria-label="`${skill.name}: ${skill.label}`"
      >
        <span
          v-for="step in LEVEL_STEPS"
          :key="step"
          class="lang-cell__step"
          :class="{ 'lang-cell__step--on': step <= skill.rank }"
        />
      </span>
      <q-tooltip>{{ skill.name }} — {{ skill.label }}</q-tooltip>
    </div>
  </div>

  <!-- Not a language skills answer: shown as it is rather than guessed at. -->
  <span v-else-if="fallback">{{ fallback }}</span>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { normalizeLanguageSkills } from '@inscriva/common/domain/registration';
import type { TableCellProps } from '@/components/event/table/tableCells/TableCellProps';
import {
  type LanguageSkillEntry,
  useLanguageSkills,
} from '@/composables/languageSkills';

// One dot per level above none, as in the registration details.
const LEVEL_STEPS = [1, 2, 3, 4];

const { props: cellProps } = defineProps<TableCellProps>();
const { entriesOf } = useLanguageSkills();

// The answer of a language skills question, or its `languageSkills` column.
const skills = computed<LanguageSkillEntry[]>(() =>
  entriesOf(normalizeLanguageSkills(cellProps.value)),
);

const fallback = computed<string>(() => {
  const value: unknown = cellProps.value;
  if (value == null || value === '') {
    return '';
  }
  if (typeof value === 'object') {
    return Object.entries(value)
      .map(([key, level]) => `${key}: ${String(level)}`)
      .join(', ');
  }
  return typeof value === 'string' ? value : JSON.stringify(value);
});
</script>

<style scoped lang="scss">
.lang-cell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;

  &__item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: default;
  }

  &__code {
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.02em;
    color: var(--md3-on-surface-variant);
  }

  &__meter {
    display: inline-flex;
    gap: 3px;
  }

  &__step {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--md3-outline-variant);
  }

  &__step--on {
    background: var(--md3-primary);
  }

  &--dense {
    gap: 2px 8px;

    .lang-cell__step {
      width: 5px;
      height: 5px;
    }
  }
}
</style>
