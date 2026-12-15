<template>
  <q-field
    :model-value="model"
    :label
    :dense
    :clearable
    class="icon-picker"
    outlined
    rounded
    stack-label
    data-test="icon-picker"
    @clear="model = null"
  >
    <template #control>
      <div
        class="icon-picker__control row items-center no-wrap"
        tabindex="0"
        role="button"
        :aria-label="label"
        @keydown.enter.prevent="open = true"
        @keydown.space.prevent="open = true"
      >
        <q-icon
          v-if="model"
          :name="model"
          size="24px"
        />
        <span
          class="icon-picker__name ellipsis"
          :class="{ 'icon-picker__name--empty': !model }"
        >
          {{ model ? iconLabel(model) : t('choose') }}
        </span>
      </div>
    </template>

    <template #append>
      <q-icon
        name="arrow_drop_down"
        class="icon-picker__arrow"
        :class="{ 'icon-picker__arrow--open': open }"
      />
    </template>

    <icon-picker-menu
      v-model="model"
      v-model:open="open"
      :suggestions
      fit
    />
  </q-field>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconPickerMenu from '@/components/common/inputs/IconPickerMenu.vue';
import { iconLabel } from '@/utils/materialIcons';

// A field showing the chosen icon; it opens the icon grid.
const {
  label,
  dense = false,
  clearable = false,
  suggestions,
} = defineProps<{
  label?: string | undefined;
  dense?: boolean | undefined;
  clearable?: boolean | undefined;
  suggestions?: readonly string[] | undefined;
}>();

const model = defineModel<string | null | undefined>();

const { t } = useI18n();

const open = ref<boolean>(false);
</script>

<style scoped>
.icon-picker__control {
  gap: 12px;
  min-height: 24px;
  width: 100%;
  outline: none;
  cursor: pointer;
}

.icon-picker__name {
  min-width: 0;
  color: var(--md3-on-surface);
}

.icon-picker__name--empty {
  color: var(--md3-on-surface-variant);
}

.icon-picker__arrow {
  transition: transform 150ms ease;
}

.icon-picker__arrow--open {
  transform: rotate(180deg);
}

@media (prefers-reduced-motion: reduce) {
  .icon-picker__arrow {
    transition: none;
  }
}
</style>

<i18n lang="yaml" locale="en">
choose: 'Choose an icon'
</i18n>

<i18n lang="yaml" locale="de">
choose: 'Symbol wählen'
</i18n>

<i18n lang="yaml" locale="fr">
choose: 'Choisir une icône'
</i18n>

<i18n lang="yaml" locale="pl">
choose: 'Wybierz ikonę'
</i18n>

<i18n lang="yaml" locale="cs">
choose: 'Vybrat ikonu'
</i18n>
