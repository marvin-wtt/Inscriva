<template>
  <div>
    <div>
      <div class="text-subtitle2 text-weight-bold">{{ t('title') }}</div>
      <div class="text-body2 text-on-surface-variant q-mt-xs">
        {{ t('description') }}
      </div>
    </div>

    <!-- Generated codes -->
    <template v-if="codes && codes.length">
      <recovery-code-list
        :codes
        class="q-mt-md"
      />

      <div class="row justify-end q-mt-md">
        <m-btn
          :label="t('action.done')"
          color="primary"
          @click="emit('done')"
        />
      </div>
    </template>

    <!-- Generation -->
    <template v-else>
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

      <div class="row items-center q-gutter-x-sm q-mt-md">
        <m-btn
          :label="t('action.generate')"
          color="primary"
          :loading
          @click="emit('generate')"
        />
      </div>
    </template>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import RecoveryCodeList from '@/components/settings/twoFactor/RecoveryCodeList.vue';

const { t } = useI18n();

const { codes, loading, error } = defineProps<{
  codes?: string[] | undefined;
  loading?: boolean;
  error?: string | null;
}>();

const emit = defineEmits<{
  (e: 'generate'): void;
  (e: 'done'): void;
}>();
</script>

<style scoped lang="scss">
.error-banner {
  background: var(--md3-error-container);
  color: var(--md3-on-error-container);
}
</style>

<i18n lang="yaml" locale="en">
title: 'Recovery Codes'
description: 'Recovery codes let you sign in if you lose access to your
  authenticator app. Each code can be used once. Store them somewhere safe.'
action:
  generate: 'Generate recovery codes'
  done: 'Done'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Wiederherstellungscodes'
description: 'Mit Wiederherstellungscodes kannst du dich anmelden, wenn du den
  Zugriff auf deine Authentifizierungs-App verlierst. Jeder Code kann einmal
  verwendet werden. Bewahre sie sicher auf.'
action:
  generate: 'Wiederherstellungscodes generieren'
  done: 'Fertig'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Codes de récupération'
description:
  "Les codes de récupération vous permettent de vous connecter si vous
  perdez l'accès à votre application d'authentification. Chaque code ne peut être
  utilisé qu'une seule fois. Conservez-les en lieu sûr."
action:
  generate: 'Générer des codes de récupération'
  done: 'Terminé'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Kody odzyskiwania'
description: 'Kody odzyskiwania umożliwiają logowanie, jeśli utracisz dostęp do
  aplikacji uwierzytelniającej. Każdy kod można użyć tylko raz. Przechowuj je w
  bezpiecznym miejscu.'
action:
  generate: 'Generuj kody odzyskiwania'
  done: 'Gotowe'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Kódy pro obnovení'
description: 'Kódy pro obnovení vám umožní přihlásit se, pokud ztratíte přístup
  ke své autentizační aplikaci. Každý kód lze použít jednou. Uložte si je na
  bezpečné místo.'
action:
  generate: 'Vygenerovat kódy pro obnovení'
  done: 'Hotovo'
</i18n>
