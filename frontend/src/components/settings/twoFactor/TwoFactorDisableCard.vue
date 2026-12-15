<template>
  <div>
    <div>
      <div class="text-body2 text-on-surface-variant q-mb-md">
        {{ t('description') }}
      </div>

      <q-banner
        v-if="administrator"
        dense
        class="warning-banner rounded-md q-mb-md"
        data-test="admin-2fa-disable-warning"
      >
        <template #avatar>
          <q-icon name="shield" />
        </template>
        {{ t('administratorWarning') }}
      </q-banner>

      <q-banner
        v-if="error"
        dense
        class="error-banner rounded-md q-mt-md"
      >
        <template #avatar>
          <q-icon name="warning" />
        </template>
        {{ error }}
      </q-banner>
    </div>

    <div class="row items-center q-gutter-x-sm q-mt-md">
      <m-btn
        :label="t('action.disable')"
        color="primary"
        :loading
        @click="emit('disable')"
      />
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import { storeToRefs } from 'pinia';
import { useProfileStore } from '@/stores/profile-store';

const { t } = useI18n();
const { administrator } = storeToRefs(useProfileStore());

const { loading, error } = defineProps<{
  loading?: boolean;
  error?: string | null;
}>();

const emit = defineEmits<{
  (e: 'disable'): void;
}>();
</script>

<style lang="scss" scoped>
.error-banner {
  background: var(--md3-error-container);
  color: var(--md3-on-error-container);
}

.warning-banner {
  background: var(--md3-warning-container);
  color: var(--md3-on-warning-container);
}
</style>

<i18n lang="yaml" locale="en">
description: 'Two-factor authentication is currently active.'

administratorWarning: 'You are an administrator. While two-factor authentication is disabled, your administrator rights are paused until you set it up again.'

action:
  disable: 'Disable 2FA'
</i18n>

<i18n lang="yaml" locale="de">
description: 'Die Zwei-Faktor-Authentifizierung ist derzeit aktiv.'

administratorWarning: 'Du bist Administrator. Solange die Zwei-Faktor-Authentifizierung deaktiviert ist, ruhen deine Administratorrechte, bis du sie wieder einrichtest.'

action:
  disable: '2FA deaktivieren'
</i18n>

<i18n lang="yaml" locale="fr">
description: "L'authentification à deux facteurs est actuellement active."

administratorWarning: "Vous êtes administrateur. Tant que l'authentification à deux facteurs est désactivée, vos droits d'administrateur sont suspendus jusqu'à ce que vous la configuriez à nouveau."

action:
  disable: 'Désactiver 2FA'
</i18n>

<i18n lang="yaml" locale="pl">
description: 'Uwierzytelnianie dwuskładnikowe jest obecnie aktywne.'

administratorWarning: 'Jesteś administratorem. Dopóki uwierzytelnianie dwuskładnikowe jest wyłączone, Twoje uprawnienia administratora są wstrzymane, aż skonfigurujesz je ponownie.'

action:
  disable: 'Wyłącz 2FA'
</i18n>

<i18n lang="yaml" locale="cs">
description: 'Dvoufázové ověřování je momentálně aktivní.'

administratorWarning: 'Jste administrátor. Dokud je dvoufázové ověřování vypnuté, vaše administrátorská práva jsou pozastavena, dokud si ho znovu nenastavíte.'

action:
  disable: 'Deaktivovat 2FA'
</i18n>
