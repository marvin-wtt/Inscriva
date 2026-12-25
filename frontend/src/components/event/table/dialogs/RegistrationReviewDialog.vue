<template>
  <!-- Where a pending registration is decided: accepted or waitlisted. -->
  <responsive-dialog
    ref="dialogRef"
    :snap-points="flagged ? [0.6, 'full'] : undefined"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="personName"
      icon="rule"
      :width="flagged ? 720 : 480"
      no-form
      closable
      @cancel="onDialogCancel"
    >
      <div class="column no-wrap review-body">
        <i18n-t
          keypath="text"
          tag="p"
          class="text-body2 q-my-none"
        >
          <template #name>
            <strong>{{ personName }}</strong>
          </template>
        </i18n-t>

        <div
          v-if="placesLeft !== null"
          class="text-body2 row items-center no-wrap"
          :class="full ? 'text-error' : 'text-on-surface-variant'"
          data-test="review-places"
        >
          <q-icon
            :name="full ? 'group_off' : 'group'"
            class="q-mr-sm"
          />
          {{ full ? t('places.full') : t('places.left', placesLeft) }}
        </div>

        <template v-if="flagged">
          <q-banner
            class="bg-error-container text-on-error-container rounded-lg"
            data-test="review-mismatch"
          >
            <template #avatar>
              <q-icon name="error" />
            </template>
            {{ t('mismatch') }}
          </q-banner>

          <proof-record-list
            :records="registration.proofRecords ?? {}"
            :displayed="registration.displayedProofRecords ?? null"
            :event-id
            :files="registration.proofFiles"
          />

          <q-checkbox
            v-model="proofChecked"
            :label="t('field.proofChecked')"
            color="error"
            data-test="review-proof-checked"
          />
        </template>

        <q-checkbox
          v-if="anyTemplate"
          v-model="sendMessage"
          :label="t('field.sendMessage')"
          color="primary"
          dense
        />
        <span
          v-else
          class="text-caption text-on-surface-variant"
        >
          {{ t('field.noTemplate') }}
        </span>
      </div>

      <template #actions>
        <m-btn
          v-for="action in actions"
          :key="action.status"
          :label="action.label"
          :disable="action.disable"
          :color="action.primary ? 'primary' : 'secondary'"
          :unelevated="action.primary"
          :outline="!action.primary"
          rounded
          :data-test="`review-${action.status.toLowerCase()}`"
          @click="decide(action.status)"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import type { Registration } from '@inscriva/common/entities';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import ProofRecordList from '@/components/event/table/dialogs/ProofRecordList.vue';
import type { ReviewDecision } from '@/components/event/table/registrationDecision';

type Status = ReviewDecision['status'];

defineEmits([...useDialogPluginComponent.emits]);

const { registration, placesLeft, hasTemplate } = defineProps<{
  registration: Registration;
  // For the documents the proof linked to.
  eventId?: string | undefined;
  // Null: no limit applies, or it couldn't be counted.
  placesLeft: number | null;
  hasTemplate: Record<Status, boolean>;
}>();

const { t } = useI18n();
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

const flagged = computed<boolean>(() => !!registration.displayedProofRecords);
const full = computed<boolean>(() => placesLeft !== null && placesLeft <= 0);
const anyTemplate = computed<boolean>(
  () => hasTemplate.ACCEPTED || hasTemplate.WAITLISTED,
);

const proofChecked = ref<boolean>(false);
// A flagged registration leaves pending only once the proof is checked.
const undecidable = computed<boolean>(
  () => flagged.value && !proofChecked.value,
);
const sendMessage = ref<boolean>(true);

const personName = computed<string>(() => {
  const { firstName, lastName } = registration.computedData;
  const fullName = `${firstName?.trim() ?? ''} ${lastName?.trim() ?? ''}`;

  return fullName.trim() || '?';
});

// The likely decision first: a place while there is one, else the list.
const actions = computed(() => {
  const accept = {
    status: 'ACCEPTED' as const,
    label: full.value ? t('action.acceptAnyway') : t('action.accept'),
    disable: undecidable.value,
    primary: !full.value,
  };
  const waitlist = {
    status: 'WAITLISTED' as const,
    label: t('action.waitlist'),
    disable: undecidable.value,
    primary: full.value,
  };

  return full.value ? [accept, waitlist] : [waitlist, accept];
});

function decide(status: Status) {
  onDialogOK({
    status,
    confirmProofMismatch: flagged.value ? proofChecked.value : undefined,
    suppressMessage: hasTemplate[status] ? !sendMessage.value : undefined,
  } satisfies ReviewDecision);
}
</script>

<style scoped>
.review-body {
  gap: 16px;
}
</style>

<i18n locale="en" lang="yaml">
title: 'Review registration'
text: '{name} is waiting for your decision.'
places:
  full: 'No places left to accept: accepting goes over the limit.'
  left: 'One place left to accept. | {n} places left to accept.'
mismatch: "The registrant's browser showed some questions kept as proof differently than saved. Check the marked questions with the registrant before you decide: they may have agreed to a different text."
field:
  proofChecked: 'I clarified the differing texts with the registrant'
  sendMessage: 'Send the automated message for my decision'
  noTemplate: 'No message template configured — no notification will be sent.'
action:
  accept: 'Accept'
  acceptAnyway: 'Accept anyway'
  waitlist: 'Put on waiting list'
</i18n>

<i18n locale="de" lang="yaml">
title: 'Anmeldung prüfen'
text: '{name} wartet auf deine Entscheidung.'
places:
  full: 'Keine Plätze mehr frei: Annehmen überschreitet das Limit.'
  left: 'Noch ein Platz frei. | Noch {n} Plätze frei.'
mismatch: 'Der Browser der angemeldeten Person hat einige als Nachweis gespeicherte Fragen anders angezeigt als gespeichert. Kläre die markierten Fragen mit der angemeldeten Person, bevor du entscheidest: Sie hat womöglich einem anderen Text zugestimmt.'
field:
  proofChecked: 'Ich habe die abweichenden Texte mit der angemeldeten Person geklärt'
  sendMessage: 'Die automatische Nachricht zu meiner Entscheidung senden'
  noTemplate: 'Keine Nachrichtenvorlage konfiguriert — es wird keine Benachrichtigung gesendet.'
action:
  accept: 'Annehmen'
  acceptAnyway: 'Trotzdem annehmen'
  waitlist: 'Auf die Warteliste'
</i18n>

<i18n locale="fr" lang="yaml">
title: "Vérifier l'inscription"
text: '{name} attend ta décision.'
places:
  full: 'Plus aucune place à accorder : accepter dépasse la limite.'
  left: 'Encore une place à accorder. | Encore {n} places à accorder.'
mismatch: "Le navigateur de la personne inscrite a affiché certaines questions conservées comme preuve autrement qu'enregistré. Vérifie les questions marquées avec la personne inscrite avant de décider : elle a peut-être accepté un autre texte."
field:
  proofChecked: "J'ai clarifié les textes divergents avec la personne inscrite"
  sendMessage: 'Envoyer le message automatique correspondant à ma décision'
  noTemplate: 'Aucun modèle de message configuré — aucune notification ne sera envoyée.'
action:
  accept: 'Accepter'
  acceptAnyway: 'Accepter quand même'
  waitlist: "Mettre sur liste d'attente"
</i18n>

<i18n locale="pl" lang="yaml">
title: 'Sprawdź zgłoszenie'
text: '{name} czeka na Twoją decyzję.'
places:
  full: 'Brak wolnych miejsc: przyjęcie przekroczy limit.'
  left: 'Zostało jedno miejsce. | Zostało miejsc: {n}.'
mismatch: 'Przeglądarka osoby zgłaszającej wyświetliła niektóre pytania zachowane jako dowód inaczej, niż zapisano. Przed decyzją wyjaśnij zaznaczone pytania z osobą zgłaszającą: mogła zgodzić się na inny tekst.'
field:
  proofChecked: 'Wyjaśniłem(-am) różniące się teksty z osobą zgłaszającą'
  sendMessage: 'Wyślij automatyczną wiadomość o mojej decyzji'
  noTemplate: 'Brak skonfigurowanego szablonu wiadomości — nie zostanie wysłane żadne powiadomienie.'
action:
  accept: 'Przyjmij'
  acceptAnyway: 'Przyjmij mimo to'
  waitlist: 'Na listę oczekujących'
</i18n>

<i18n locale="cs" lang="yaml">
title: 'Zkontrolovat přihlášku'
text: '{name} čeká na tvé rozhodnutí.'
places:
  full: 'Žádná volná místa: přijetí překročí limit.'
  left: 'Zbývá jedno místo. | Zbývá míst: {n}.'
mismatch: 'Prohlížeč přihlášené osoby zobrazil některé otázky uložené jako doklad jinak, než jsou uloženy. Před rozhodnutím vyjasni označené otázky s přihlášenou osobou: mohla souhlasit s jiným textem.'
field:
  proofChecked: 'Rozdílné texty jsem vyjasnil/a s přihlášenou osobou'
  sendMessage: 'Odeslat automatickou zprávu k mému rozhodnutí'
  noTemplate: 'Žádná šablona zprávy není nakonfigurována — žádné oznámení nebude odesláno.'
action:
  accept: 'Přijmout'
  acceptAnyway: 'Přesto přijmout'
  waitlist: 'Na čekací listinu'
</i18n>
