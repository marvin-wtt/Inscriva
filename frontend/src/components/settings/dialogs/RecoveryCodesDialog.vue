<template>
  <responsive-dialog
    ref="dialogRef"
    :persistent="!!recoveryCodes"
    @hide="onDialogHide"
  >
    <dialog-card
      :title="t('title')"
      :subtitle="t('subtitle')"
      icon="key"
      :width="520"
      closable
      @submit="onSubmit"
      @cancel="onClose"
    >
      <recovery-code-list
        v-if="recoveryCodes"
        :codes="recoveryCodes"
      />
      <div
        v-else-if="!generate"
        class="text-body2 text-on-surface-variant"
      >
        {{ t('replace') }}
      </div>

      <q-banner
        v-if="error"
        dense
        class="bg-error-container text-on-error-container rounded-md q-mt-md"
      >
        <template #avatar>
          <q-icon name="warning" />
        </template>
        {{ error }}
      </q-banner>

      <template #actions>
        <template v-if="recoveryCodes">
          <m-btn
            :label="t('action.done')"
            type="submit"
            color="primary"
          />
        </template>
        <template v-else>
          <m-btn
            :label="t('action.cancel')"
            color="primary"
            text
            @click="onClose"
          />
          <m-btn
            :label="t('action.generate')"
            :loading
            type="submit"
            color="primary"
            data-test="recovery-codes-generate"
          />
        </template>
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { storeToRefs } from 'pinia';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import RecoveryCodeList from '@/components/settings/twoFactor/RecoveryCodeList.vue';
import { useRecoveryCodeStore } from '@/stores/recovery-code-store';

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK } = useDialogPluginComponent();
const { t } = useI18n();

const { generate } = defineProps<{
  /** The first codes, right after the first second factor: no question asked */
  generate?: boolean;
}>();

const recoveryCodeStore = useRecoveryCodeStore();
const {
  codes: recoveryCodes,
  isLoading: loading,
  error,
} = storeToRefs(recoveryCodeStore);

if (generate) {
  void recoveryCodeStore.generate();
}

function onSubmit() {
  if (recoveryCodes.value) {
    onClose();
  } else {
    void recoveryCodeStore.generate();
  }
}

function onClose() {
  recoveryCodeStore.clear();
  onDialogOK();
}
</script>

<i18n lang="yaml" locale="en">
title: 'Recovery codes'
subtitle: 'Each code signs you in once if you can’t use your passkey or authenticator app.'
replace: 'New codes replace the ones you saved before; those stop working.'
action:
  cancel: 'Cancel'
  generate: 'Generate new codes'
  done: 'Done'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Wiederherstellungscodes'
subtitle: 'Jeder Code meldet dich einmal an, falls du deinen Passkey oder deine Authenticator-App nicht verwenden kannst.'
replace: 'Neue Codes ersetzen die bisher gespeicherten; diese funktionieren dann nicht mehr.'
action:
  cancel: 'Abbrechen'
  generate: 'Neue Codes erzeugen'
  done: 'Fertig'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Codes de récupération'
subtitle: 'Chaque code vous connecte une fois si vous ne pouvez pas utiliser votre clé d’accès ou votre application d’authentification.'
replace: 'Les nouveaux codes remplacent ceux enregistrés auparavant, qui ne fonctionnent plus.'
action:
  cancel: 'Annuler'
  generate: 'Générer de nouveaux codes'
  done: 'Terminé'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Kody odzyskiwania'
subtitle: 'Każdy kod zaloguje Cię raz, jeśli nie możesz użyć klucza dostępu ani aplikacji uwierzytelniającej.'
replace: 'Nowe kody zastępują wcześniej zapisane; tamte przestają działać.'
action:
  cancel: 'Anuluj'
  generate: 'Wygeneruj nowe kody'
  done: 'Gotowe'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Kódy pro obnovení'
subtitle: 'Každý kód vás jednou přihlásí, pokud nemůžete použít přístupový klíč ani ověřovací aplikaci.'
replace: 'Nové kódy nahradí dříve uložené; ty pak přestanou fungovat.'
action:
  cancel: 'Zrušit'
  generate: 'Vygenerovat nové kódy'
  done: 'Hotovo'
</i18n>
