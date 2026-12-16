<template>
  <auth-panel
    icon="mark_email_unread"
    :title="t('title')"
    :description="t('description')"
    :back="{ name: 'login' }"
    :error
    @submit="sendVerificationEmail"
  >
    <template #actions>
      <m-btn
        :label="
          countdown > 0
            ? t('action.resendIn', { time: countdown })
            : t('action.resend')
        "
        type="submit"
        :loading
        :disable="countdown > 0"
        color="primary"
        size="lg"
        rounded
        tonal
      />
    </template>
  </auth-panel>
</template>

<script lang="ts" setup>
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth-store';
import { storeToRefs } from 'pinia';
import AuthPanel from '@/components/auth/AuthPanel.vue';

const { t } = useI18n();

const authStore = useAuthStore();
const { isLoading: loading, error } = storeToRefs(authStore);

authStore.reset();

const DEFAULT_COUNTDOWN_SECONDS = 30;
const countdown = ref<number>(DEFAULT_COUNTDOWN_SECONDS);
let intervalId: number | undefined;

onMounted(() => {
  startCountdown();
});

function startCountdown() {
  // Clear any existing interval to avoid duplicates
  if (intervalId) {
    clearInterval(intervalId);
  }

  countdown.value = DEFAULT_COUNTDOWN_SECONDS;
  intervalId = window.setInterval(() => {
    if (countdown.value > 0) {
      countdown.value--;
    } else {
      clearInterval(intervalId);
    }
  }, 1000);
}

async function sendVerificationEmail() {
  await authStore.sendVerifyEmail();

  startCountdown();
}
</script>

<i18n lang="yaml" locale="en">
title: 'Check your inbox'
description: 'We sent you a link to confirm your email address. Open it and you can sign in right after. Nothing arrived? Check your spam folder or send it again.'
action:
  resend: 'Send again'
  resendIn: 'Send again in {time}s'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Schau in dein Postfach'
description: 'Wir haben dir einen Link geschickt, mit dem du deine E-Mail-Adresse bestätigst. Öffne ihn, danach kannst du dich direkt anmelden. Nichts angekommen? Schau in deinen Spam-Ordner oder lass ihn dir erneut senden.'
action:
  resend: 'Erneut senden'
  resendIn: 'Erneut senden in {time}s'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Consulte ta boîte mail'
description: 'Nous t’avons envoyé un lien pour confirmer ton adresse e-mail. Ouvre-le et tu pourras te connecter juste après. Rien reçu ? Vérifie tes spams ou renvoie-le.'
action:
  resend: 'Renvoyer'
  resendIn: 'Renvoyer dans {time}s'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Sprawdź skrzynkę'
description: 'Wysłaliśmy Ci link do potwierdzenia adresu e-mail. Otwórz go, a zaraz potem możesz się zalogować. Nic nie dotarło? Sprawdź folder spam lub wyślij link ponownie.'
action:
  resend: 'Wyślij ponownie'
  resendIn: 'Wyślij ponownie za {time}s'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Mrkni do schránky'
description: 'Poslali jsme ti odkaz pro potvrzení e-mailové adresy. Otevři ho a hned potom se můžeš přihlásit. Nic nepřišlo? Zkontroluj složku se spamem nebo si ho pošli znovu.'
action:
  resend: 'Poslat znovu'
  resendIn: 'Poslat znovu za {time}s'
</i18n>
