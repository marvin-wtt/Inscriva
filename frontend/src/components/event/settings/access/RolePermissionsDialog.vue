<template>
  <q-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <!-- `lang` lets `hyphens: auto` break long compound labels correctly. -->
    <q-card
      class="roles-dialog"
      :lang="i18n.locale.value"
    >
      <q-card-section class="dialog-header row items-center no-wrap q-pb-sm">
        <q-icon
          name="security"
          color="primary"
          size="22px"
          class="q-mr-sm"
        />
        <div class="text-subtitle1 text-weight-bold">
          {{ t('title') }}
        </div>
        <q-space />
        <q-btn
          icon="close"
          flat
          round
          dense
          :aria-label="t('close')"
          @click="onDialogCancel"
        />
      </q-card-section>

      <q-separator />

      <q-card-section class="q-pa-none dialog-content">
        <div
          v-if="loading"
          class="pm-loading"
        >
          <q-spinner
            color="primary"
            size="32px"
          />
        </div>

        <div
          v-else
          class="pm-wrap"
        >
          <div
            v-for="feature in features"
            :key="feature.key"
            class="pm-feature-section"
          >
            <div class="pm-feature-heading">
              {{ t(`feature.${feature.key}`) }}
            </div>
            <div class="pm-grid">
              <section
                v-for="row in feature.rows"
                :key="row.group"
                class="pm-card"
              >
                <div class="pm-feature">
                  <q-avatar
                    size="34px"
                    class="pm-feature-avatar"
                  >
                    <q-icon
                      :name="groupIcon(row.group)"
                      size="18px"
                    />
                  </q-avatar>
                  <span class="pm-feature-label">
                    {{ groupLabel(row.group) }}
                  </span>
                </div>

                <div
                  v-for="role in roles"
                  :key="role"
                  class="pm-role-row"
                  :class="{ 'pm-role-row--none': !row.actions[role]?.length }"
                >
                  <span
                    class="md3-chip role-chip"
                    :class="roleClass(role)"
                  >
                    {{ roleLabel(role) }}
                  </span>
                  <div
                    v-if="row.actions[role]?.length"
                    class="pm-actions"
                  >
                    <q-chip
                      v-for="action in row.actions[role]"
                      :key="action"
                      dense
                      class="pm-action-chip"
                      :icon="actionIcon(action)"
                      :label="actionLabel(action)"
                    />
                  </div>
                  <q-icon
                    v-else
                    name="remove"
                    size="18px"
                    class="pm-none"
                    :aria-label="t('noAccess')"
                  />
                </div>
              </section>
            </div>
          </div>

          <!-- Access that no event role grants, so the matrix alone misleads. -->
          <div class="org-note">
            <q-icon
              name="apartment"
              size="20px"
              class="org-note-icon"
            />
            <div class="org-note-body">
              <div class="org-note-title">
                {{ t('organization.title') }}
              </div>
              <div class="org-note-text">
                {{ t('organization.description') }}
              </div>
              <div class="pm-actions org-note-actions">
                <q-chip
                  v-for="grant in organizationGrants"
                  :key="grant.permission"
                  dense
                  class="pm-action-chip"
                  :icon="actionIcon(grant.action)"
                  :label="`${groupLabel(grant.group)}: ${actionLabel(grant.action)}`"
                />
              </div>
              <div class="org-note-text org-note-limit">
                <q-icon
                  name="lock"
                  size="14px"
                />
                {{ t('organization.limit') }}
              </div>
            </div>
          </div>
        </div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import {
  splitPermission,
  usePermissionMatrix,
} from '@/composables/permissionMatrix';
import { ORGANIZATION_EVENT_PERMISSIONS } from '@inscriva/common/permissions';

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent();
const i18n = useI18n();
const t = (key: string) => i18n.t(key);
// Wrapped rather than destructured: `te` reads `this` internally.
const te = (key: string) => i18n.te(key);

const { load, roles, rows } = usePermissionMatrix('event');

const loading = ref(true);

onMounted(async () => {
  try {
    await load();
  } finally {
    loading.value = false;
  }
});

/**
 * Features in display order, each with its groups in order. Groups the server
 * sends that are not listed still render, under "Other" at the end: a new
 * permission must never silently vanish from the matrix.
 */
const FEATURES: { key: string; groups: string[] }[] = [
  { key: 'event', groups: ['event', 'managers', 'audit'] },
  {
    key: 'participants',
    groups: [
      'registrations',
      'messages',
      'message_templates',
      'table_templates',
      'files',
    ],
  },
  { key: 'accommodation', groups: ['rooms', 'rooms.beds'] },
  {
    key: 'program',
    groups: ['program_items', 'tasks', 'chores', 'chore_assignments'],
  },
  {
    key: 'finances',
    groups: [
      'expenses',
      'payouts',
      'income',
      'payments',
      'transfers',
      'finances',
    ],
  },
];

/** How a role's actions in one group read: from seeing to configuring. */
const ACTION_ORDER = [
  'view',
  'create',
  'edit',
  'delete',
  'export',
  'sign',
  'adjust',
  'refund',
  'configure',
];

const GROUP_ICONS: Record<string, string> = {
  event: 'tune',
  files: 'folder_open',
  registrations: 'how_to_reg',
  managers: 'manage_accounts',
  messages: 'mail',
  message_templates: 'mark_email_read',
  table_templates: 'table_chart',
  rooms: 'meeting_room',
  'rooms.beds': 'bed',
  program_items: 'event_note',
  tasks: 'task_alt',
  chores: 'cleaning_services',
  chore_assignments: 'checklist',
  expenses: 'receipt_long',
  payouts: 'payments',
  income: 'savings',
  payments: 'point_of_sale',
  transfers: 'sync_alt',
  finances: 'tune',
  audit: 'history',
};

/** Group keys whose translation predates the derived name. */
const GROUP_I18N_ALIAS: Record<string, string> = {
  'rooms.beds': 'beds',
  program_items: 'program',
};

const ACTION_ICONS: Record<string, string> = {
  view: 'visibility',
  create: 'add_circle',
  edit: 'edit',
  delete: 'delete',
  export: 'download',
  sign: 'draw',
  adjust: 'edit_note',
  refund: 'undo',
  configure: 'settings',
};

// `edit:own` sorts with `edit`; unknown verbs go last.
function actionRank(action: string): number {
  const index = ACTION_ORDER.indexOf(action.split(':')[0] ?? action);
  return index === -1 ? ACTION_ORDER.length : index;
}

const features = computed(() => {
  const sorted = rows.value.map((row) => ({
    ...row,
    actions: Object.fromEntries(
      Object.entries(row.actions).map(([role, actions]) => [
        role,
        [...actions].sort((a, b) => actionRank(a) - actionRank(b)),
      ]),
    ),
  }));
  const listed = new Set(FEATURES.flatMap((f) => f.groups));
  const other = sorted.filter((row) => !listed.has(row.group));

  return [
    ...FEATURES.map((feature) => ({
      key: feature.key,
      rows: feature.groups.flatMap(
        (group) => sorted.find((row) => row.group === group) ?? [],
      ),
    })),
    { key: 'other', rows: other },
  ].filter((feature) => feature.rows.length > 0);
});

/**
 * The fixed set an administrator of the owning organization holds on every event
 * it owns, without a manager record. Read from the shared constant the backend
 * enforces rather than restated here, so the two cannot drift — it is
 * deliberately absent from `GET /permissions`, which only serves role grants.
 */
const organizationGrants = computed(() =>
  ORGANIZATION_EVENT_PERMISSIONS.map((permission) => ({
    permission,
    ...splitPermission('event', permission),
  })),
);

const KNOWN_ROLE_CLASSES = [
  'director',
  'coordinator',
  'treasurer',
  'counselor',
  'viewer',
];

function roleClass(role: string): string {
  const normalized = role.toLowerCase();
  return `role--${KNOWN_ROLE_CLASSES.includes(normalized) ? normalized : 'viewer'}`;
}

function roleLabel(role: string): string {
  const key = `role.${role.toLowerCase()}`;
  return te(key) ? t(key) : role;
}

function groupLabel(group: string): string {
  const key = `permissions.group.${GROUP_I18N_ALIAS[group] ?? group}`;
  return te(key) ? t(key) : group;
}

/** `edit:own` reads "Edit (own)": only on records the user owns. */
function actionLabel(action: string): string {
  const [verb = action, qualifier] = action.split(':');
  const key = `permissions.action.${verb}`;
  const label = te(key) ? t(key) : verb;

  return qualifier === 'own' ? `${label} (${t('permissions.own')})` : label;
}

function groupIcon(group: string): string {
  return GROUP_ICONS[group] ?? 'category';
}

function actionIcon(action: string): string {
  const [verb = action] = action.split(':');
  return ACTION_ICONS[verb] ?? 'circle';
}
</script>

<style scoped>
.roles-dialog {
  width: 100%;
  max-width: min(1000px, 95vw);
}

.dialog-header {
  padding: 16px 16px 12px;
}

.dialog-content {
  max-height: 75vh;
  overflow-y: auto;
}

.pm-wrap {
  padding: 16px;
}

.pm-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px;
}

/* Columns rather than a grid, so cards of different heights pack without gaps. */
.pm-feature-section + .pm-feature-section {
  margin-top: 8px;
}

.pm-feature-heading {
  margin: 0 0 8px;
  color: var(--md3-on-surface-variant);
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.pm-grid {
  columns: 340px;
  column-gap: 12px;
}

.pm-card {
  break-inside: avoid;
  margin-bottom: 12px;
  overflow: hidden;
  border: 1px solid var(--md3-outline-variant);
  border-radius: 16px;
  background: var(--md3-surface);
}

.pm-feature {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--md3-outline-variant);
  background: var(--md3-surface-container-low);
}

.pm-feature-avatar {
  flex: none;
  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface-variant);
}

.pm-feature-label {
  min-width: 0;
  overflow-wrap: anywhere;
  hyphens: auto;
  color: var(--md3-on-surface);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.25;
}

/* Role chip and its grants side by side; both columns wrap instead of overlapping. */
.pm-role-row {
  display: grid;
  grid-template-columns: minmax(0, 7.5rem) minmax(0, 1fr);
  align-items: center;
  justify-items: start;
  gap: 12px;
  min-height: 44px;
  padding: 8px 12px;
}

.pm-role-row + .pm-role-row {
  border-top: 1px solid var(--md3-outline-variant);
}

.pm-role-row--none .role-chip {
  opacity: 0.6;
}

.pm-actions {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  gap: 6px;
}

.pm-action-chip {
  height: auto;
  min-height: 28px;
  max-width: 100%;
  margin: 0;
  padding: 4px 8px;
  border-radius: 8px;
  background: var(--md3-surface-container-high);
  color: var(--md3-on-surface-variant);

  font-size: 12px;
  font-weight: 500;
}

.pm-action-chip :deep(.q-chip__content) {
  white-space: normal;
  overflow-wrap: anywhere;
  hyphens: auto;
  line-height: 1.2;
}

.pm-action-chip :deep(.q-icon) {
  margin-right: 5px;
  font-size: 15px;
}

.pm-none {
  color: var(--md3-outline);
}

.org-note {
  display: flex;
  gap: 12px;

  margin-top: 16px;
  padding: 14px 16px;
  border: 1px solid var(--md3-outline-variant);
  border-radius: 16px;
  background: var(--md3-surface-container-low);
}

.org-note-icon {
  flex: none;
  margin-top: 2px;
  color: var(--md3-primary);
}

.org-note-body {
  min-width: 0;
}

.org-note-title {
  color: var(--md3-on-surface);
  font-size: 13px;
  font-weight: 600;
}

.org-note-text {
  margin-top: 4px;
  color: var(--md3-on-surface-variant);
  font-size: 12px;
  line-height: 1.45;
}

.org-note-actions {
  justify-content: flex-start;
  margin-top: 10px;
}

.org-note-limit {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  font-weight: 500;
}

.md3-chip {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  min-height: 24px;
  margin: 0;
  padding: 3px 10px;
  overflow-wrap: anywhere;
  hyphens: auto;
  text-align: center;
  line-height: 1.2;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 500;
}

.role--director {
  background: var(--md3-primary-container);
  color: var(--md3-on-primary-container);
}

.role--coordinator {
  background: var(--md3-secondary-container);
  color: var(--md3-on-secondary-container);
}

.role--treasurer {
  background: var(--md3-secondary-container);
  color: var(--md3-on-secondary-container);
}

.role--counselor {
  background: var(--md3-tertiary-container);
  color: var(--md3-on-tertiary-container);
}

.role--viewer {
  background: var(--md3-surface-container-highest);
  color: var(--md3-on-surface-variant);
}
</style>

<i18n lang="yaml" locale="en">
title: 'Role permissions'
close: 'Close'
noAccess: 'No access'

feature:
  event: 'Event'
  participants: 'Participants & communication'
  accommodation: 'Accommodation'
  program: 'Program & duties'
  finances: 'Finances'
  other: 'Other'

role:
  coordinator: 'Coordinator'
  treasurer: 'Treasurer'
  counselor: 'Counselor'
  director: 'Director'
  viewer: 'Viewer'

permissions:
  group:
    event: 'Event settings'
    files: 'Files'
    registrations: 'Registrations'
    managers: 'Team access'
    messages: 'Messages'
    message_templates: 'Message templates'
    table_templates: 'Table templates'
    rooms: 'Rooms'
    beds: 'Beds'
    program: 'Program'
    tasks: 'Tasks'
    chores: 'Chores'
    chore_assignments: 'Duty roster'
    expenses: 'Expenses'
    payouts: 'Payouts'
    income: 'Income'
    payments: 'Fee payments'
    transfers: 'Transfers between funds'
    finances: 'Finance settings'
    audit: 'Audit log'
  action:
    view: 'View'
    create: 'Create'
    edit: 'Edit'
    delete: 'Delete'
    export: 'Export'
    configure: 'Configure'
    sign: 'Sign'
    adjust: 'Adjust'
    refund: 'Refund'
  own: 'own'

organization:
  title: 'Organization administrators have partial access'
  description: 'Administrators of the organization that owns this event always have the following access, even without being listed as a member. It cannot be removed here.'
  limit: 'They can never see registrations, participants or their personal data.'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Rollenberechtigungen'
close: 'Schließen'
noAccess: 'Kein Zugriff'

feature:
  event: 'Veranstaltung'
  participants: 'Teilnehmende & Kommunikation'
  accommodation: 'Unterbringung'
  program: 'Programm & Dienste'
  finances: 'Finanzen'
  other: 'Sonstiges'

role:
  coordinator: 'Koordination'
  treasurer: 'Kasse'
  counselor: 'Betreuung'
  director: 'Leitung'
  viewer: 'Lesezugriff'

permissions:
  group:
    event: 'Veranstaltungseinstellungen'
    files: 'Dateien'
    registrations: 'Anmeldungen'
    managers: 'Team-Zugriff'
    messages: 'Nachrichten'
    message_templates: 'Nachrichtenvorlagen'
    table_templates: 'Tabellenvorlagen'
    rooms: 'Räume'
    beds: 'Betten'
    program: 'Programm'
    tasks: 'Aufgaben'
    chores: 'Diensttypen'
    chore_assignments: 'Dienstplan'
    expenses: 'Ausgaben'
    payouts: 'Auszahlungen'
    income: 'Einnahmen'
    payments: 'Teilnahmebeiträge'
    transfers: 'Umbuchungen'
    finances: 'Finanzeinstellungen'
    audit: 'Änderungsprotokoll'
  action:
    view: 'Anzeigen'
    create: 'Erstellen'
    edit: 'Bearbeiten'
    delete: 'Löschen'
    export: 'Exportieren'
    configure: 'Einrichten'
    sign: 'Unterschreiben'
    adjust: 'Anpassen'
    refund: 'Erstatten'
  own: 'eigene'

organization:
  title: 'Organisations-Administratoren haben eingeschränkten Zugriff'
  description: 'Administratoren der Organisation, der diese Veranstaltung gehört, haben immer den folgenden Zugriff, auch ohne als Mitglied aufgeführt zu sein. Er kann hier nicht entzogen werden.'
  limit: 'Sie können niemals Anmeldungen, Teilnehmer oder deren personenbezogene Daten einsehen.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Permissions par rôle'
close: 'Fermer'
noAccess: 'Aucun accès'

feature:
  event: 'Événement'
  participants: 'Participants & communication'
  accommodation: 'Hébergement'
  program: 'Programme & services'
  finances: 'Finances'
  other: 'Autres'

role:
  coordinator: 'Coordination'
  treasurer: 'Trésorerie'
  counselor: 'Encadrement'
  director: 'Direction'
  viewer: 'Lecture seule'

permissions:
  group:
    event: "Paramètres de l'événement"
    files: 'Fichiers'
    registrations: 'Inscriptions'
    managers: 'Accès équipe'
    messages: 'Messages'
    message_templates: 'Modèles de messages'
    table_templates: 'Modèles de tableaux'
    rooms: 'Chambres'
    beds: 'Lits'
    program: 'Programme'
    tasks: 'Tâches'
    chores: 'Corvées'
    chore_assignments: 'Plan des corvées'
    expenses: 'Dépenses'
    payouts: 'Versements'
    income: 'Recettes'
    payments: 'Paiements des participations'
    transfers: 'Virements entre caisses'
    finances: 'Paramètres financiers'
    audit: 'Journal d’audit'
  action:
    view: 'Voir'
    create: 'Créer'
    edit: 'Modifier'
    delete: 'Supprimer'
    export: 'Exporter'
    configure: 'Configurer'
    sign: 'Signer'
    adjust: 'Ajuster'
    refund: 'Rembourser'
  own: 'les siens'

organization:
  title: "Les administrateurs de l'organisation ont un accès partiel"
  description: "Les administrateurs de l'organisation propriétaire de cet événement disposent toujours des accès suivants, même sans figurer parmi les membres. Ils ne peuvent pas être retirés ici."
  limit: 'Ils ne peuvent jamais consulter les inscriptions, les participants ni leurs données personnelles.'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Uprawnienia ról'
close: 'Zamknij'
noAccess: 'Brak dostępu'

feature:
  event: 'Wydarzenie'
  participants: 'Uczestnicy i komunikacja'
  accommodation: 'Zakwaterowanie'
  program: 'Program i dyżury'
  finances: 'Finanse'
  other: 'Inne'

role:
  coordinator: 'Koordynacja'
  treasurer: 'Skarbnik'
  counselor: 'Opieka'
  director: 'Kierownictwo'
  viewer: 'Podgląd'

permissions:
  group:
    event: 'Ustawienia wydarzenia'
    files: 'Pliki'
    registrations: 'Rejestracje'
    managers: 'Dostęp zespołu'
    messages: 'Wiadomości'
    message_templates: 'Szablony wiadomości'
    table_templates: 'Szablony tabel'
    rooms: 'Pokoje'
    beds: 'Łóżka'
    program: 'Program'
    tasks: 'Zadania'
    chores: 'Obowiązki'
    chore_assignments: 'Grafik dyżurów'
    expenses: 'Wydatki'
    payouts: 'Wypłaty'
    income: 'Przychody'
    payments: 'Wpłaty opłat za udział'
    transfers: 'Przeniesienia między kasami'
    finances: 'Ustawienia finansów'
    audit: 'Dziennik zmian'
  action:
    view: 'Podgląd'
    create: 'Tworzenie'
    edit: 'Edycja'
    delete: 'Usuwanie'
    export: 'Eksport'
    configure: 'Konfigurowanie'
    sign: 'Podpisywanie'
    adjust: 'Korygowanie'
    refund: 'Zwracanie'
  own: 'własne'

organization:
  title: 'Administratorzy organizacji mają częściowy dostęp'
  description: 'Administratorzy organizacji będącej właścicielem tego wydarzenia zawsze mają poniższy dostęp, nawet jeśli nie są wymienieni jako członkowie. Nie można go tutaj odebrać.'
  limit: 'Nigdy nie mogą zobaczyć rejestracji, uczestników ani ich danych osobowych.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Oprávnění rolí'
close: 'Zavřít'
noAccess: 'Bez přístupu'

feature:
  event: 'Akce'
  participants: 'Účastníci a komunikace'
  accommodation: 'Ubytování'
  program: 'Program a služby'
  finances: 'Finance'
  other: 'Ostatní'

role:
  coordinator: 'Koordinace'
  treasurer: 'Pokladna'
  counselor: 'Dozor'
  director: 'Vedení'
  viewer: 'Jen čtení'

permissions:
  group:
    event: 'Nastavení akce'
    files: 'Soubory'
    registrations: 'Registrace'
    managers: 'Přístup týmu'
    messages: 'Zprávy'
    message_templates: 'Šablony zpráv'
    table_templates: 'Šablony tabulek'
    rooms: 'Pokoje'
    beds: 'Lůžka'
    program: 'Program'
    tasks: 'Úkoly'
    chores: 'Povinnosti'
    chore_assignments: 'Rozpis služeb'
    expenses: 'Výdaje'
    payouts: 'Výplaty'
    income: 'Příjmy'
    payments: 'Platby poplatků'
    transfers: 'Převody mezi pokladnami'
    finances: 'Nastavení financí'
    audit: 'Protokol změn'
  action:
    view: 'Zobrazit'
    create: 'Vytvořit'
    edit: 'Upravit'
    delete: 'Smazat'
    export: 'Exportovat'
    configure: 'Nastavit'
    sign: 'Podepsat'
    adjust: 'Upravit'
    refund: 'Vrátit'
  own: 'vlastní'

organization:
  title: 'Správci organizace mají částečný přístup'
  description: 'Správci organizace, která vlastní tuto akci, mají vždy následující přístup, i když nejsou uvedeni jako členové. Zde jej nelze odebrat.'
  limit: 'Nikdy nemohou vidět registrace, účastníky ani jejich osobní údaje.'
</i18n>
