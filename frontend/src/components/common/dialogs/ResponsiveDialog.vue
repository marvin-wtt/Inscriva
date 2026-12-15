<template>
  <!-- A bottom sheet on phones, a centred dialog elsewhere. Both are driven
       the same way, so this can be the root of a dialog plugin component:
       `<responsive-dialog ref="dialogRef" @hide="onDialogHide">`. -->
  <bottom-sheet
    v-if="quasar.screen.lt.sm"
    v-model="open"
    :persistent
    :no-focus
    :snap-points
    no-padding
    @hide="emit('hide')"
  >
    <slot />
  </bottom-sheet>
  <q-dialog
    v-else
    v-model="open"
    :persistent
    :no-focus
    :class="{ 'responsive-dialog--top': anchorTop }"
    @hide="emit('hide')"
  >
    <slot />
  </q-dialog>
</template>

<script lang="ts" setup>
import { useQuasar } from 'quasar';
import BottomSheet, { type SnapPoint } from '@/components/BottomSheet.vue';

const {
  persistent = false,
  snapPoints = undefined,
  noFocus = false,
  anchorTop = false,
} = defineProps<{
  persistent?: boolean;
  noFocus?: boolean;
  snapPoints?: SnapPoint[] | undefined;
  /**
   * Keep the dialog's top edge in place while its content changes height,
   * instead of centring it: what sits at its top never moves.
   */
  anchorTop?: boolean;
}>();

const emit = defineEmits<{
  hide: [];
}>();

const quasar = useQuasar();
// Bind with v-model, or drive it via show()/hide().
const open = defineModel<boolean>({ default: false });

defineExpose({
  show: () => (open.value = true),
  hide: () => (open.value = false),
});
</script>

<style>
/* Unscoped: Quasar teleports the dialog out of this component. The class
   lands on the dialog's root, the layout is its inner container's. */
.responsive-dialog--top .q-dialog__inner {
  align-items: flex-start;
  padding-top: 48px;
}
</style>
