<template>
  <settings-group
    :title="t('title')"
    :description="t('disclaimer.description')"
    danger
  >
    <q-item class="consequences">
      <q-item-section>
        <ul class="text-body2 text-on-surface-variant q-my-none">
          <li
            v-for="key in consequences"
            :key="key"
          >
            {{ t(`disclaimer.${key}`) }}
          </li>
        </ul>
      </q-item-section>
    </q-item>

    <template v-if="blocked">
      <q-item
        class="blockers"
        data-test="account-deletion-blockers"
      >
        <q-item-section avatar>
          <q-icon
            name="block"
            color="error"
          />
        </q-item-section>
        <q-item-section>
          <q-item-label class="text-weight-medium">
            {{ t('blockers.title') }}
          </q-item-label>
          <q-item-label caption>
            {{ t('blockers.description') }}
          </q-item-label>
        </q-item-section>
      </q-item>
      <settings-row
        v-for="blocker in blockers"
        :key="`${blocker.type}-${blocker.id}`"
        :icon="BLOCKER_ICONS[blocker.type]"
        :label="blocker.type === 'event' ? to(blocker.name) : blocker.name"
        :caption="t(`blockers.${blocker.type}`)"
        :to="blockerRoute(blocker)"
      />
    </template>

    <settings-row
      icon="delete_forever"
      :label="t('action.delete')"
      :caption="t('disclaimer.irreversible')"
      danger
      clickable
      :disable="blocked"
      data-test="account-delete"
      @click="emit('delete')"
    />
  </settings-group>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { AccountDeletionBlocker } from '@inscriva/common/entities';
import type { RouteLocationRaw } from 'vue-router';
import SettingsGroup from '@/components/settings/SettingsGroup.vue';
import SettingsRow from '@/components/settings/SettingsRow.vue';
import { useObjectTranslation } from '@/composables/objectTranslation';

const { t } = useI18n();
const { to } = useObjectTranslation();

// `null` while unknown; the server refuses a blocked deletion either way.
const { blockers } = defineProps<{
  blockers: AccountDeletionBlocker[] | null;
}>();

const emit = defineEmits<{
  (e: 'delete'): void;
}>();

const BLOCKER_ICONS: Record<AccountDeletionBlocker['type'], string> = {
  event: 'event',
  newsletter: 'campaign',
  organization: 'corporate_fare',
};

const blocked = computed(() => !!blockers && blockers.length > 0);

function blockerRoute(blocker: AccountDeletionBlocker): RouteLocationRaw {
  switch (blocker.type) {
    case 'event':
      return {
        name: 'management.event.settings.access',
        params: { eventId: blocker.id },
      };
    case 'newsletter':
      return {
        name: 'management.newsletter',
        params: { newsletterId: blocker.id },
      };
    case 'organization':
      return {
        name: 'management.organization.members',
        params: { organizationId: blocker.id },
      };
  }
}

const consequences = [
  'dataRemoval',
  'accessLoss',
  'collaborationImpact',
  'auditRetention',
] as const;
</script>

<style lang="scss" scoped>
.consequences,
.blockers {
  padding: 12px 20px;
}

.consequences ul {
  padding-left: 1.25rem;

  li + li {
    margin-top: 4px;
  }
}
</style>

<i18n lang="yaml" locale="en">
title: 'Delete account'

disclaimer:
  title: 'Delete Your Account'
  description: 'Deleting your account is a permanent action and cannot be undone. Please review the following before proceeding:'
  dataRemoval: 'All your personal information, settings, and associated data will be permanently deleted.'
  accessLoss: 'You will lose access to all events, tools, and services associated with your account.'
  collaborationImpact: 'Collaborators may no longer see your contributions.'
  auditRetention: 'Changes you made to events stay in their audit log, with your name, for up to two years.'
  irreversible: 'This action is irreversible.'

blockers:
  title: 'Your account cannot be deleted yet'
  description: 'You are the only director, owner or administrator of the following. Give another person that role or delete them first.'
  event: 'Event'
  newsletter: 'Newsletter'
  organization: 'Organization'

action:
  delete: 'Delete account'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Konto löschen'

disclaimer:
  title: 'Dein Konto löschen'
  description: 'Das Löschen deines Kontos ist dauerhaft und kann nicht rückgängig gemacht werden. Bitte prüfe Folgendes, bevor du fortfährst:'
  dataRemoval: 'Alle deine persönlichen Informationen, Einstellungen und zugehörigen Daten werden dauerhaft gelöscht.'
  accessLoss: 'Du verlierst den Zugriff auf alle Veranstaltungen, Tools und Dienste, die mit deinem Konto verbunden sind.'
  collaborationImpact: 'Mitarbeiter können deine Beiträge möglicherweise nicht mehr sehen.'
  auditRetention: 'Deine Änderungen an Veranstaltungen bleiben mit deinem Namen bis zu zwei Jahre im Änderungsprotokoll erhalten.'
  irreversible: 'Diese Aktion ist endgültig.'

blockers:
  title: 'Dein Konto kann noch nicht gelöscht werden'
  description: 'Du bist die einzige Person mit Leitungs-, Inhaber- bzw. Administrationsrolle für die folgenden Einträge. Übertrage diese Rolle an eine andere Person oder lösche die Einträge zuerst.'
  event: 'Veranstaltung'
  newsletter: 'Newsletter'
  organization: 'Organisation'

action:
  delete: 'Konto löschen'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Supprimer le compte'

disclaimer:
  title: 'Supprimer votre compte'
  description: 'La suppression de votre compte est une action permanente et ne peut pas être annulée. Veuillez examiner les points suivants avant de continuer :'
  dataRemoval: 'Toutes vos informations personnelles, paramètres et données associées seront définitivement supprimés.'
  accessLoss: 'Vous perdrez l’accès à tous les événements, outils et services associés à votre compte.'
  collaborationImpact: 'Les collaborateurs pourraient ne plus voir vos contributions.'
  auditRetention: 'Les modifications que vous avez apportées aux événements restent dans leur journal d’audit, avec votre nom, pendant deux ans au maximum.'
  irreversible: 'Cette action est irréversible.'

blockers:
  title: 'Votre compte ne peut pas encore être supprimé'
  description: 'Vous êtes la seule personne ayant un rôle de direction, de gestion ou d’administration pour les éléments suivants. Attribuez ce rôle à une autre personne ou supprimez-les d’abord.'
  event: 'Événement'
  newsletter: 'Newsletter'
  organization: 'Organisation'

action:
  delete: 'Supprimer le compte'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Usuń konto'

disclaimer:
  title: 'Usunięcie konta'
  description: 'Usunięcie konta jest działaniem trwałym i nieodwracalnym. Przed kontynuowaniem zapoznaj się z poniższymi informacjami:'
  dataRemoval: 'Wszystkie Twoje dane osobowe, ustawienia i powiązane informacje zostaną trwale usunięte.'
  accessLoss: 'Utracisz dostęp do wszystkich wydarzeń, narzędzi i usług powiązanych z Twoim kontem.'
  collaborationImpact: 'Inni współpracownicy mogą nie mieć już dostępu do Twoich treści.'
  auditRetention: 'Zmiany wprowadzone przez Ciebie w wydarzeniach pozostaną w ich dzienniku zmian wraz z Twoim imieniem i nazwiskiem przez maksymalnie dwa lata.'
  irreversible: 'Ta operacja jest ostateczna.'

blockers:
  title: 'Nie można jeszcze usunąć Twojego konta'
  description: 'Jesteś jedyną osobą z rolą kierownictwa, zarządzania lub administracji w poniższych pozycjach. Przekaż tę rolę innej osobie lub najpierw je usuń.'
  event: 'Wydarzenie'
  newsletter: 'Newsletter'
  organization: 'Organizacja'

action:
  delete: 'Usuń konto'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Smazat účet'

disclaimer:
  title: 'Smazání účtu'
  description: 'Smazání vašeho účtu je trvalý a nevratný krok. Před pokračováním si prosím přečtěte následující:'
  dataRemoval: 'Všechny vaše osobní údaje, nastavení a související data budou trvale odstraněny.'
  accessLoss: 'Ztratíte přístup ke všem akcím, nástrojům a službám spojeným s vaším účtem.'
  collaborationImpact: 'Spolupracovníci již nemusí mít přístup k vašim příspěvkům.'
  auditRetention: 'Změny, které jste provedli v akcích, zůstanou v jejich protokolu změn s vaším jménem až dva roky.'
  irreversible: 'Tato akce je nevratná.'

blockers:
  title: 'Váš účet zatím nelze smazat'
  description: 'Jste jedinou osobou s rolí vedení, správy či administrace u následujících položek. Předejte tuto roli jiné osobě nebo je nejprve smažte.'
  event: 'Akce'
  newsletter: 'Newsletter'
  organization: 'Organizace'

action:
  delete: 'Smazat účet'
</i18n>
