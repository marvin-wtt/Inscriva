<template>
  <nav
    class="auth-footer-links row wrap justify-center items-center text-caption"
    :aria-label="t('label')"
  >
    <router-link :to="{ name: 'imprint' }">{{ t('imprint') }}</router-link>
    <router-link :to="{ name: 'privacy-policy' }">
      {{ t('privacy_policy') }}
    </router-link>
    <router-link :to="{ name: 'contact' }">{{ t('contact') }}</router-link>
    <!-- A plain href: the docs are a separate site, not a route -->
    <a
      :href="docsUrl()"
      target="_blank"
      rel="noopener"
    >
      {{ t('help') }}
    </a>
  </nav>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import { docsUrl } from '@/utils/docsUrl';

const { t } = useI18n();
</script>

<style scoped>
.auth-footer-links {
  gap: 4px 20px;
}

.auth-footer-links a {
  color: inherit;
  font-weight: 600;
  text-decoration: none;
}

.auth-footer-links a:hover,
.auth-footer-links a:focus-visible {
  text-decoration: underline;
}
</style>

<i18n lang="yaml" locale="en">
label: 'Footer navigation'
imprint: 'Imprint'
privacy_policy: 'Privacy Policy'
contact: 'Contact'
help: 'Help'
</i18n>

<i18n lang="yaml" locale="de">
label: 'Fußzeilennavigation'
imprint: 'Impressum'
privacy_policy: 'Datenschutzerklärung'
contact: 'Kontakt'
help: 'Hilfe'
</i18n>

<i18n lang="yaml" locale="fr">
label: 'Navigation de pied de page'
imprint: 'Mentions légales'
privacy_policy: 'Politique de confidentialité'
contact: 'Contact'
help: 'Aide'
</i18n>

<i18n lang="yaml" locale="pl">
label: 'Nawigacja w stopce'
imprint: 'Nota prawna'
privacy_policy: 'Polityka prywatności'
contact: 'Kontakt'
help: 'Pomoc'
</i18n>

<i18n lang="yaml" locale="cs">
label: 'Navigace v zápatí'
imprint: 'Tiráž'
privacy_policy: 'Zásady ochrany osobních údajů'
contact: 'Kontakt'
help: 'Nápověda'
</i18n>
