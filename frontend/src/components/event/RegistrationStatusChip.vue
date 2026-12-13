<template>
  <component
    :is="editable ? 'button' : 'span'"
    class="registration-chip"
    :class="[
      `registration-chip--${tone}`,
      { 'registration-chip--editable': editable },
    ]"
    :type="editable ? 'button' : undefined"
    :disabled="editable ? loading : undefined"
    :aria-label="editable ? `${label} – ${t('edit')}` : undefined"
    :data-test="`registration-status-${status.kind}`"
    @click="editable && emit('edit')"
  >
    <q-spinner
      v-if="loading"
      size="14px"
    />
    <q-icon
      v-else
      :name="icon"
      size="14px"
    />
    {{ label }}
    <q-icon
      v-if="editable && !loading"
      name="edit"
      size="13px"
      class="registration-chip__edit"
    />
    <q-tooltip
      v-if="hint"
      anchor="bottom start"
      self="top start"
    >
      {{ hint }}
    </q-tooltip>
  </component>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Event } from '@inscriva/common/entities';
import {
  registrationStatus,
  type RegistrationStatusKind,
} from '@/composables/registrationStatus';

const {
  event,
  editable = false,
  loading = false,
} = defineProps<{
  event: Event;
  editable?: boolean;
  loading?: boolean;
}>();

const emit = defineEmits<{
  edit: [];
}>();

const { t, d } = useI18n();

const status = computed(() => registrationStatus(event));

type Tone = 'primary' | 'warning' | 'info' | 'neutral' | 'purged' | 'error';

const appearance: Record<RegistrationStatusKind, { icon: string; tone: Tone }> =
  {
    purged: { icon: 'auto_delete', tone: 'purged' },
    organizationDraft: { icon: 'edit_note', tone: 'error' },
    organizationPending: { icon: 'gpp_maybe', tone: 'error' },
    organizationRejected: { icon: 'gpp_bad', tone: 'error' },
    open: { icon: 'check_circle', tone: 'primary' },
    closes: { icon: 'schedule', tone: 'warning' },
    opens: { icon: 'event_upcoming', tone: 'info' },
    unscheduled: { icon: 'event_note', tone: 'neutral' },
    closed: { icon: 'lock', tone: 'neutral' },
  };

const icon = computed<string>(() => appearance[status.value.kind].icon);
const tone = computed<Tone>(() => appearance[status.value.kind].tone);

const label = computed<string>(() => {
  const { kind, date } = status.value;
  if (kind === 'open' && !date) {
    return t('status.openIndefinitely');
  }
  return t(`status.${kind}`, date ? { date: d(new Date(date), 'short') } : {});
});

const hint = computed<string | null>(() => {
  const kind = status.value.kind;
  return kind.startsWith('organization')
    ? t(`hint.${kind}`, { organization: event.organizationName })
    : null;
});
</script>

<style scoped>
.registration-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;

  min-height: 26px;
  margin: 0;
  padding: 3px 10px;
  border: none;
  border-radius: 999px;

  font-family: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
}

.registration-chip--editable {
  cursor: pointer;
  transition: filter 0.15s ease;
}

.registration-chip--editable:hover {
  filter: brightness(0.95);
}

.registration-chip--editable:focus-visible {
  outline: 2px solid var(--md3-primary);
  outline-offset: 2px;
}

.registration-chip--editable:disabled {
  cursor: default;
  opacity: 0.7;
}

.registration-chip__edit {
  margin-left: 2px;
  opacity: 0.7;
}

.registration-chip--primary {
  background: var(--md3-primary);
  color: var(--md3-on-primary);
}

.registration-chip--warning {
  background: var(--md3-warning-container);
  color: var(--md3-on-warning-container);
}

.registration-chip--info {
  background: var(--md3-info-container);
  color: var(--md3-on-info-container);
}

.registration-chip--neutral,
.registration-chip--purged {
  background: var(--md3-surface-container-highest);
  color: var(--md3-on-surface-variant);
}

/* Marked like a deleted table cell. */
.registration-chip--purged {
  border: 1px dashed var(--md3-outline);
  font-style: italic;
}

/* Nothing the manager configures changes it until the organization is
   verified. */
.registration-chip--error {
  background: var(--md3-error-container);
  color: var(--md3-on-error-container);
}
</style>

<i18n lang="yaml" locale="en">
edit: 'Change registration window'
status:
  purged: 'Data deleted'
  organizationDraft: 'Organization incomplete'
  organizationPending: 'Pending verification'
  organizationRejected: 'Organization rejected'
  openIndefinitely: 'Registration open'
  open: 'Open until {date}'
  closes: 'Closes {date}'
  opens: 'Opens {date}'
  unscheduled: 'Registration not scheduled'
  closed: 'Registration closed'
hint:
  organizationDraft: "{organization} hasn't been submitted for verification yet, so this event is hidden from the public listing and refuses registrations."
  organizationPending: '{organization} is still awaiting verification, so this event is hidden from the public listing and refuses registrations — whatever its registration window says.'
  organizationRejected: '{organization} was not verified, so this event is hidden from the public listing and refuses registrations. Correct its details and submit it for verification again.'
</i18n>

<i18n lang="yaml" locale="de">
edit: 'Anmeldezeitraum ändern'
status:
  purged: 'Daten gelöscht'
  organizationDraft: 'Organisation unvollständig'
  organizationPending: 'Verifizierung ausstehend'
  organizationRejected: 'Organisation abgelehnt'
  openIndefinitely: 'Anmeldung offen'
  open: 'Offen bis {date}'
  closes: 'Schließt {date}'
  opens: 'Öffnet {date}'
  unscheduled: 'Anmeldung nicht geplant'
  closed: 'Anmeldung geschlossen'
hint:
  organizationDraft: '{organization} wurde noch nicht zur Verifizierung eingereicht, daher ist diese Veranstaltung nicht öffentlich sichtbar und nimmt keine Anmeldungen an.'
  organizationPending: '{organization} wartet noch auf die Verifizierung. Diese Veranstaltung ist daher nicht öffentlich sichtbar und lehnt Anmeldungen ab — unabhängig vom Anmeldezeitraum.'
  organizationRejected: '{organization} wurde nicht verifiziert. Diese Veranstaltung ist daher nicht öffentlich sichtbar und lehnt Anmeldungen ab. Korrigiere die Angaben und reiche sie erneut zur Verifizierung ein.'
</i18n>

<i18n lang="yaml" locale="fr">
edit: "Modifier la période d'inscription"
status:
  purged: 'Données supprimées'
  organizationDraft: 'Organisation incomplète'
  organizationPending: 'Vérification en attente'
  organizationRejected: 'Organisation refusée'
  openIndefinitely: 'Inscription ouverte'
  open: "Ouvert jusqu'au {date}"
  closes: 'Ferme le {date}'
  opens: 'Ouvre le {date}'
  unscheduled: 'Inscription non planifiée'
  closed: 'Inscription fermée'
hint:
  organizationDraft: "{organization} n'a pas encore été soumise à la vérification : cet événement est masqué de la liste publique et refuse les inscriptions."
  organizationPending: "{organization} attend encore sa vérification : cet événement est masqué de la liste publique et refuse les inscriptions, quelle que soit sa période d'inscription."
  organizationRejected: "{organization} n'a pas été vérifiée : cet événement est masqué de la liste publique et refuse les inscriptions. Corrige ses informations et soumets-la à nouveau."
</i18n>

<i18n lang="yaml" locale="pl">
edit: 'Zmień okres rejestracji'
status:
  purged: 'Dane usunięte'
  organizationDraft: 'Organizacja niekompletna'
  organizationPending: 'Oczekuje na weryfikację'
  organizationRejected: 'Organizacja odrzucona'
  openIndefinitely: 'Rejestracja otwarta'
  open: 'Otwarte do {date}'
  closes: 'Zamyka się {date}'
  opens: 'Otwiera się {date}'
  unscheduled: 'Rejestracja nie zaplanowana'
  closed: 'Rejestracja zamknięta'
hint:
  organizationDraft: '{organization} nie została jeszcze zgłoszona do weryfikacji, więc to wydarzenie jest ukryte na liście publicznej i odrzuca zapisy.'
  organizationPending: '{organization} wciąż oczekuje na weryfikację, więc to wydarzenie jest ukryte na liście publicznej i odrzuca zapisy — niezależnie od okresu rejestracji.'
  organizationRejected: '{organization} nie została zweryfikowana, więc to wydarzenie jest ukryte na liście publicznej i odrzuca zapisy. Popraw dane i zgłoś ją ponownie do weryfikacji.'
</i18n>

<i18n lang="yaml" locale="cs">
edit: 'Změnit registrační období'
status:
  purged: 'Údaje smazány'
  organizationDraft: 'Organizace nedokončena'
  organizationPending: 'Čeká na ověření'
  organizationRejected: 'Organizace zamítnuta'
  openIndefinitely: 'Registrace otevřena'
  open: 'Otevřeno do {date}'
  closes: 'Uzavírá se {date}'
  opens: 'Otevírá se {date}'
  unscheduled: 'Registrace není naplánována'
  closed: 'Registrace uzavřena'
hint:
  organizationDraft: '{organization} ještě nebyla odeslána k ověření, takže tato akce je skrytá ve veřejném seznamu a odmítá registrace.'
  organizationPending: '{organization} stále čeká na ověření, takže tato akce je skrytá ve veřejném seznamu a odmítá registrace — bez ohledu na registrační období.'
  organizationRejected: '{organization} nebyla ověřena, takže tato akce je skrytá ve veřejném seznamu a odmítá registrace. Uprav její údaje a odešli ji znovu k ověření.'
</i18n>
