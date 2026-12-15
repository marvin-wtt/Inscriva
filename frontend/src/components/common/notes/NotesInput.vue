<template>
  <q-field
    :model-value="modelValue"
    :label
    outlined
    rounded
    data-test="notes-input"
    @click="focusFromField"
  >
    <template #prepend>
      <slot name="prepend">
        <q-icon name="description" />
      </slot>
    </template>

    <template #control>
      <editor-content
        v-if="editor"
        :editor
        class="notes-editor notes-content full-width"
      />
    </template>

    <template #append>
      <!-- One of several languages: only the field being edited shows its
           buttons, kept in place so nothing shifts as focus moves. -->
      <notes-toolbar
        v-if="editor"
        :editor
        class="notes-input__toolbar"
        :class="{ 'notes-input__toolbar--hidden': translated && !focused }"
      />
      <slot name="append" />
    </template>
  </q-field>
</template>

<script lang="ts" setup>
import { inject, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { EditorContent, useEditor } from '@tiptap/vue-3';
import Placeholder from '@tiptap/extension-placeholder';
import {
  notesExtensions,
  useNotesModel,
} from '@/components/common/notes/notesEditor';
import NotesToolbar from '@/components/common/notes/NotesToolbar.vue';
import { TRANSLATED_FIELD_KEY } from '@/components/common/inputs/translatedField';

const { label } = defineProps<{
  label: string;
}>();

const modelValue = defineModel<string | null | undefined>();

const emit = defineEmits<{
  focus: [];
  blur: [];
}>();

const { t } = useI18n();

const translated = inject(TRANSLATED_FIELD_KEY, ref(false));
const focused = ref<boolean>(false);

const editor = useEditor({
  extensions: [
    ...notesExtensions((item) => t('checkboxLabel', { item })),
    Placeholder.configure({ placeholder: () => t('placeholder') }),
  ],
  content: modelValue.value ?? '',
  contentType: 'markdown',
  onFocus: () => {
    focused.value = true;
    emit('focus');
  },
  onBlur: () => {
    focused.value = false;
    emit('blur');
  },
  onUpdate: ({ editor }) => onEditorUpdate(editor),
});

const { onUpdate: onEditorUpdate } = useNotesModel(editor, modelValue);

// Clicks on the field's padding or icon should still land in the editor.
function focusFromField(event: MouseEvent) {
  if (!(event.target as Element).closest('.ProseMirror, .q-menu')) {
    editor.value?.commands.focus('end');
  }
}

onBeforeUnmount(() => {
  editor.value?.destroy();
});
</script>

<style src="./notesContent.css"></style>

<style scoped>
/* Pin icon and buttons to the first line, not the middle of a long note. */
:deep(.q-field__prepend),
:deep(.q-field__append) {
  align-self: flex-start;
  height: 56px;
}

.notes-input__toolbar {
  transition: opacity 150ms ease;
}

.notes-input__toolbar--hidden {
  visibility: hidden;
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .notes-input__toolbar {
    transition: none;
  }
}

/* Textarea-like: the field grows from the top instead of centring one line. */
:deep(.q-field__native) {
  align-items: flex-start;
}

/* The MD3 theme gives auto-height outlined fields 4px; this tops it up to the
   16px the single-line fields use. */
.notes-editor {
  padding: 12px 0;
  line-height: 24px;
}

/* Room for a few lines up front; the whole area takes clicks. */
.notes-editor :deep(.ProseMirror) {
  min-height: 72px;
  outline: none;
}

/* Like a native input's placeholder, shown only once the label has floated out
   of the way: ProseMirror's focus class can be set while the field still
   counts as blurred, which drew the placeholder over the resting label. */
.q-field--float
  .notes-editor
  :deep(.ProseMirror-focused p.is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  float: left;
  height: 0;
  pointer-events: none;
  color: var(--md3-on-surface-variant);
}
</style>

<i18n lang="yaml" locale="en">
placeholder: 'Add details, a list or a checklist…'
checkboxLabel: 'Checklist item: {item}'
</i18n>

<i18n lang="yaml" locale="de">
placeholder: 'Details, eine Liste oder eine Checkliste hinzufügen…'
checkboxLabel: 'Checklisten-Punkt: {item}'
</i18n>

<i18n lang="yaml" locale="fr">
placeholder: 'Ajoute des détails, une liste ou une checklist…'
checkboxLabel: 'Élément de checklist : {item}'
</i18n>

<i18n lang="yaml" locale="pl">
placeholder: 'Dodaj szczegóły, listę lub listę kontrolną…'
checkboxLabel: 'Pozycja listy kontrolnej: {item}'
</i18n>

<i18n lang="yaml" locale="cs">
placeholder: 'Přidej podrobnosti, seznam nebo kontrolní seznam…'
checkboxLabel: 'Položka kontrolního seznamu: {item}'
</i18n>
