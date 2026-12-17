<template>
  <page-state-handler
    padding
    :loading
    :error
    class="row justify-center"
  >
    <div
      v-if="user"
      class="settings-shell column no-wrap col-12"
    >
      <header class="identity column items-center text-center">
        <q-avatar
          size="88px"
          color="tertiary-container"
          text-color="on-tertiary-container"
          class="identity__avatar"
        >
          {{ initials }}
        </q-avatar>
        <h1 class="text-h5 text-weight-medium q-mt-md q-mb-none">
          {{ user.name }}
        </h1>
        <div class="text-body2 text-on-surface-variant q-mt-xs">
          {{ user.email }}
        </div>
      </header>

      <settings-group :title="t('group.details')">
        <settings-row
          icon="person"
          :label="t('name')"
          :caption="user.name"
          clickable
          data-test="profile-name-row"
          @click="editName"
        />
        <settings-row
          icon="translate"
          :label="t('language.label')"
          :caption="`${languageName} · ${t('language.hint')}`"
          clickable
          data-test="profile-language-row"
          @click="editLanguage"
        />
      </settings-group>

      <settings-group :title="t('group.contact')">
        <settings-row
          icon="email"
          :label="t('email.label')"
          :caption="user.email"
          clickable
          data-test="profile-email-row"
          @click="editEmail"
        />
        <q-item
          v-if="pendingEmail"
          class="pending"
          data-test="email-change-pending"
        >
          <q-item-section avatar>
            <q-icon
              name="mark_email_unread"
              color="primary"
            />
          </q-item-section>
          <q-item-section class="text-body2">
            {{ t('email.pending', { email: pendingEmail }) }}
          </q-item-section>
        </q-item>
      </settings-group>

      <settings-group :title="t('export.title')">
        <settings-row
          icon="download"
          :label="t('export.label')"
          :caption="t('export.comingSoon')"
          disable
        />
      </settings-group>

      <delete-account-group
        :blockers
        @delete="deleteProfile"
      />
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useQuasar } from 'quasar';
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import SettingsGroup from '@/components/settings/SettingsGroup.vue';
import SettingsRow from '@/components/settings/SettingsRow.vue';
import NameDialog from '@/components/settings/dialogs/NameDialog.vue';
import LanguageDialog from '@/components/settings/dialogs/LanguageDialog.vue';
import EmailDialog from '@/components/settings/dialogs/EmailDialog.vue';
import DeleteAccountGroup from '@/components/settings/DeleteAccountGroup.vue';
import SafeDeleteDialog from '@/components/common/dialogs/SafeDeleteDialog.vue';
import type { AccountDeletionBlocker } from '@inscriva/common/entities';
import { useAPIService } from '@/services/APIService';
import { useProfileStore } from '@/stores/profile-store';
import { initials as nameInitials } from '@/utils/initials';
import { APP_LANGUAGES, sameLanguage } from '@/utils/appLocale';

const { t } = useI18n();
const quasar = useQuasar();
const apiService = useAPIService();

const profileStore = useProfileStore();
const { user, isLoading: loading, error } = storeToRefs(profileStore);

const initials = computed(() => nameInitials(user.value?.name));

const languageName = computed<string>(() => {
  const locale = user.value?.locale ?? '';
  return (
    APP_LANGUAGES.find((language) => sameLanguage(language.value, locale))
      ?.label ?? locale
  );
});

const blockers = ref<AccountDeletionBlocker[] | null>(null);

async function loadBlockers() {
  blockers.value = await apiService.fetchDeletionBlockers().catch(() => null);
}

void loadBlockers();

// The address changes only once the link sent to it is opened
const pendingEmail = ref<string>();

function editName() {
  quasar
    .dialog({
      component: NameDialog,
      componentProps: { name: user.value?.name ?? '' },
    })
    .onOk((name: string) => {
      void profileStore.updateProfile({ name });
    });
}

function editLanguage() {
  quasar
    .dialog({
      component: LanguageDialog,
      componentProps: { locale: user.value?.locale ?? '' },
    })
    .onOk((locale: string) => {
      void profileStore.updateProfile({ locale });
    });
}

function editEmail() {
  quasar
    .dialog({
      component: EmailDialog,
      componentProps: { current: user.value?.email ?? '' },
    })
    .onOk((email: string) => {
      profileStore.updateProfile({ email }).then(
        () => (pendingEmail.value = email),
        () => undefined,
      );
    });
}

function deleteProfile() {
  quasar
    .dialog({
      component: SafeDeleteDialog,
      componentProps: {
        title: t('delete.title'),
        message: t('delete.message'),
        value: user.value?.email,
        label: t('delete.label'),
      },
    })
    .onOk(() => {
      // A refusal is already shown; refresh in case ownership changed meanwhile.
      void profileStore.deleteProfile().catch(loadBlockers);
    });
}
</script>

<style lang="scss" scoped>
.settings-shell {
  max-width: 720px;
  gap: 28px;
}

.identity {
  padding: 8px 0 4px;
}

.identity__avatar {
  font-size: 2rem;
  font-weight: 500;
}

.pending {
  padding: 12px 20px;
  background-color: var(--md3-secondary-container);
  color: var(--md3-on-secondary-container);
}
</style>

<i18n lang="yaml" locale="en">
group:
  details: 'Personal details'
  contact: 'Contact'
name: 'Name'
language:
  label: 'Language'
  hint: 'used for emails'
email:
  label: 'Email address'
  pending: 'We sent a link to {email}. Your email address changes once you open it.'

export:
  title: 'Your data'
  label: 'Export all data related to this account'
  comingSoon: 'Not available yet.'

delete:
  title: 'Permanently delete your account'
  message: 'Are you sure you want to delete your account? This action is irreversible.'
  label: 'E-Mail'
</i18n>

<i18n lang="yaml" locale="de">
group:
  details: 'Persönliche Angaben'
  contact: 'Kontakt'
name: 'Name'
language:
  label: 'Sprache'
  hint: 'für E-Mails'
email:
  label: 'E-Mail-Adresse'
  pending: 'Wir haben einen Link an {email} geschickt. Deine E-Mail-Adresse ändert sich, sobald du ihn öffnest.'

export:
  title: 'Deine Daten'
  label: 'Alle Daten dieses Kontos exportieren'
  comingSoon: 'Noch nicht verfügbar.'

delete:
  title: 'Dein Konto dauerhaft löschen'
  message: 'Bist du sicher, dass du dein Konto löschen möchtest? Diese Aktion ist endgültig.'
  label: 'E-Mail'
</i18n>

<i18n lang="yaml" locale="fr">
group:
  details: 'Informations personnelles'
  contact: 'Contact'
name: 'Nom'
language:
  label: 'Langue'
  hint: 'pour les e-mails'
email:
  label: 'Adresse e-mail'
  pending: 'Nous avons envoyé un lien à {email}. Votre adresse e-mail change dès que vous l’ouvrez.'

export:
  title: 'Vos données'
  label: 'Exporter toutes les données de ce compte'
  comingSoon: 'Pas encore disponible.'

delete:
  title: 'Supprimer définitivement votre compte'
  message: 'Êtes-vous sûr de vouloir supprimer votre compte ? Cette action est irréversible.'
  label: 'E-mail'
</i18n>

<i18n lang="yaml" locale="pl">
group:
  details: 'Dane osobowe'
  contact: 'Kontakt'
name: 'Imię i nazwisko'
language:
  label: 'Język'
  hint: 'dla e-maili'
email:
  label: 'Adres e-mail'
  pending: 'Wysłaliśmy link na adres {email}. Twój adres e-mail zmieni się, gdy go otworzysz.'

export:
  title: 'Twoje dane'
  label: 'Eksportuj wszystkie dane tego konta'
  comingSoon: 'Jeszcze niedostępne.'

delete:
  title: 'Trwale usuń swoje konto'
  message: 'Czy na pewno chcesz usunąć swoje konto? Ta operacja jest nieodwracalna.'
  label: 'E-mail'
</i18n>

<i18n lang="yaml" locale="cs">
group:
  details: 'Osobní údaje'
  contact: 'Kontakt'
name: 'Jméno'
language:
  label: 'Jazyk'
  hint: 'pro e-maily'
email:
  label: 'E-mailová adresa'
  pending: 'Poslali jsme odkaz na {email}. Vaše e-mailová adresa se změní, jakmile ho otevřete.'

export:
  title: 'Vaše data'
  label: 'Exportovat všechna data tohoto účtu'
  comingSoon: 'Zatím není k dispozici.'

delete:
  title: 'Trvale odstranit účet'
  message: 'Opravdu chcete odstranit svůj účet? Tato akce je nevratná.'
  label: 'E-mail'
</i18n>
