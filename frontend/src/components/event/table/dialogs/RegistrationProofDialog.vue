<template>
  <!-- The questions kept as proof, as the person saw and answered them. -->
  <responsive-dialog
    ref="dialogRef"
    :snap-points="[0.6, 'full']"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="name"
      icon="verified"
      no-form
      closable
      @cancel="onDialogCancel"
    >
      <div class="column q-gutter-y-md">
        <div class="text-body2 text-on-surface-variant">
          {{ t('hint') }}
        </div>

        <q-banner
          v-if="displayed"
          class="bg-error-container text-on-error-container rounded-lg"
          data-test="proof-mismatch"
        >
          <template #avatar>
            <q-icon name="error" />
          </template>
          {{ t('mismatch') }}
        </q-banner>

        <proof-record-list
          :records
          :displayed
          :event-id
          :files
        />
      </div>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import type {
  ProofFile,
  ProofRecords,
  ProofWordings,
} from '@inscriva/common/entities';
import ProofRecordList from '@/components/event/table/dialogs/ProofRecordList.vue';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';

const { records, displayed = null } = defineProps<{
  records: ProofRecords;
  // The browser's wording, where it differed: the registration was flagged.
  displayed?: ProofWordings | null;
  eventId?: string | undefined;
  files?: Record<string, ProofFile> | undefined;
  name: string;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();
</script>

<i18n lang="yaml" locale="en">
title: 'Proof'
hint: 'The questions kept with this registration, worded and answered as the person saw them when registering.'
mismatch: "The registrant's browser showed some of these questions differently than saved. Check the marked questions with the registrant."
</i18n>

<i18n lang="yaml" locale="de">
title: 'Nachweis'
hint: 'Die mit dieser Anmeldung gespeicherten Fragen, so formuliert und beantwortet, wie die Person sie bei der Anmeldung gesehen hat.'
mismatch: 'Der Browser der angemeldeten Person hat einige dieser Fragen anders angezeigt als gespeichert. Kläre die markierten Fragen mit der angemeldeten Person.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Preuve'
hint: "Les questions conservées avec cette inscription, formulées et répondues telles que la personne les a vues lors de l'inscription."
mismatch: "Le navigateur de la personne inscrite a affiché certaines de ces questions autrement qu'enregistré. Vérifie les questions marquées avec la personne inscrite."
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Dowód'
hint: 'Pytania zachowane z tym zgłoszeniem, w brzmieniu i z odpowiedziami, jakie osoba widziała podczas zgłoszenia.'
mismatch: 'Przeglądarka osoby zgłaszającej wyświetliła niektóre z tych pytań inaczej, niż zapisano. Wyjaśnij zaznaczone pytania z osobą zgłaszającą.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Doklad'
hint: 'Otázky uložené s touto přihláškou, ve znění a s odpověďmi, jak je osoba viděla při přihlášení.'
mismatch: 'Prohlížeč přihlášené osoby zobrazil některé z těchto otázek jinak, než jsou uloženy. Vyjasni označené otázky s přihlášenou osobou.'
</i18n>
