<template>
  <!-- Informs, never blocks: the acceptance only proves which text was shown. -->
  <div
    v-if="pending.length > 0"
    class="agreements-banner row items-center no-wrap rounded-lg bg-secondary-container text-on-secondary-container"
  >
    <q-icon
      name="handshake"
      size="22px"
    />
    <div class="col text-body2">{{ t('message') }}</div>
    <m-btn
      :label="t('action.review')"
      color="secondary"
      tonal
      no-caps
      data-test="organization-agreements-review"
      @click="dialogOpen = true"
    />

    <responsive-dialog v-model="dialogOpen">
      <dialog-card
        :title="t('title')"
        :width="560"
        @submit="onAccept"
        @cancel="dialogOpen = false"
      >
        <div class="column q-gutter-y-sm">
          <q-field
            v-for="item in keys"
            :key="item.key"
            :model-value="isAccepted(item.key)"
            :rules="[(val: boolean) => val || t('rule.accept')]"
            color="on-surface"
            borderless
            dense
            hide-bottom-space
          >
            <q-checkbox
              :model-value="isAccepted(item.key)"
              :data-test="`organization-agreements-${item.key}`"
              color="primary"
              @update:model-value="(val: boolean) => setAccepted(item.key, val)"
            >
              <i18n-t
                :keypath="`agreement.${item.labelKey}`"
                tag="span"
              >
                <template #name>
                  <strong>{{ organizationName }}</strong>
                </template>
                <template #link>
                  <a
                    v-if="item.href"
                    :href="item.href"
                    target="_blank"
                    rel="noopener"
                    class="text-primary"
                    @click.stop
                  >
                    {{ t(`document.${item.labelKey}`) }}
                  </a>
                </template>
              </i18n-t>
            </q-checkbox>
          </q-field>
        </div>

        <template #actions>
          <q-btn
            :label="t('action.cancel')"
            color="primary"
            flat
            rounded
            no-caps
            @click="dialogOpen = false"
          />
          <q-btn
            :label="t('action.accept')"
            :loading="accepting"
            type="submit"
            color="primary"
            unelevated
            rounded
            no-caps
          />
        </template>
      </dialog-card>
    </responsive-dialog>
  </div>
</template>

<script lang="ts" setup>
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import { useOrganizationService } from '@/services/OrganizationService';
import { useAction } from '@/composables/action';
import type {
  LegalAgreementType,
  LegalDocumentVersion,
} from '@inscriva/common/entities';

const { organizationId, organizationName } = defineProps<{
  organizationId: string;
  organizationName: string;
}>();

const { t } = useI18n();
const router = useRouter();
const { fetchPendingAgreements, acceptAgreements } = useOrganizationService();
const { run } = useAction();

const pending = ref<LegalDocumentVersion[]>([]);
const dialogOpen = ref<boolean>(false);
const accepting = ref<boolean>(false);
const accepted = reactive<Record<string, boolean>>({});

const isAccepted = (key: string) => accepted[key] ?? false;
const setAccepted = (key: string, value: boolean) => {
  accepted[key] = value;
};

const ROUTES = {
  TERMS_OF_SERVICE: { name: 'terms', label: 'terms' },
  DATA_PROCESSING_AGREEMENT: {
    name: 'data-processing-agreement',
    label: 'dpa',
  },
} as const;

const keys = computed(() => [
  { key: 'authority', labelKey: 'authority', href: undefined },
  // Only agreements are ever pending.
  ...pending.value.map(({ type, version }) => ({
    key: type,
    labelKey: ROUTES[type as LegalAgreementType].label,
    href: router.resolve({
      name: ROUTES[type as LegalAgreementType].name,
      params: { version: version.toString() },
    }).href,
  })),
]);

async function load(id: string) {
  // Optional information: a failed load just shows no banner.
  pending.value = await fetchPendingAgreements(id).catch(() => []);
}

watch(() => organizationId, load, { immediate: true });

async function onAccept() {
  accepting.value = true;
  try {
    await run('save', () =>
      acceptAgreements(organizationId, {
        acceptedVersionIds: Object.fromEntries(
          pending.value.map(({ type, id }) => [type, id]),
        ),
        authorityConfirmed: true,
      }),
    );
    dialogOpen.value = false;
    await load(organizationId);
  } finally {
    accepting.value = false;
  }
}
</script>

<style scoped>
.agreements-banner {
  gap: 12px;
  padding: 14px 16px;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Accept the agreements'
message: 'A new version of the platform agreements is available. Please review and accept it on behalf of your organization.'
rule:
  accept: 'Please confirm to continue'
agreement:
  authority: 'I confirm that I am authorised to act on behalf of {name}.'
  terms: 'I accept the {link} on behalf of {name}.'
  dpa: 'I accept the {link} on behalf of {name}.'
document:
  terms: 'Terms of Service'
  dpa: 'Data Processing Agreement'
action:
  review: 'Review'
  accept: 'Accept'
  cancel: 'Cancel'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Vereinbarungen akzeptieren'
message: 'Eine neue Version der Plattform-Vereinbarungen ist verfügbar. Bitte prüfe und akzeptiere sie im Namen deiner Organisation.'
rule:
  accept: 'Bitte bestätige, um fortzufahren'
agreement:
  authority: 'Ich bestätige, dass ich berechtigt bin, im Namen von {name} zu handeln.'
  terms: 'Ich akzeptiere die {link} im Namen von {name}.'
  dpa: 'Ich akzeptiere den {link} im Namen von {name}.'
document:
  terms: 'Nutzungsbedingungen'
  dpa: 'Auftragsverarbeitungsvertrag'
action:
  review: 'Prüfen'
  accept: 'Akzeptieren'
  cancel: 'Abbrechen'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Accepter les accords'
message: 'Une nouvelle version des accords de la plateforme est disponible. Vérifie-la et accepte-la au nom de ton organisation.'
rule:
  accept: 'Confirme pour continuer'
agreement:
  authority: 'Je confirme être autorisé·e à agir au nom de {name}.'
  terms: 'J’accepte les {link} au nom de {name}.'
  dpa: 'J’accepte l’{link} au nom de {name}.'
document:
  terms: 'Conditions d’utilisation'
  dpa: 'Accord de traitement des données'
action:
  review: 'Vérifier'
  accept: 'Accepter'
  cancel: 'Annuler'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Zaakceptuj umowy'
message: 'Dostępna jest nowa wersja umów platformy. Sprawdź ją i zaakceptuj w imieniu swojej organizacji.'
rule:
  accept: 'Potwierdź, aby kontynuować'
agreement:
  authority: 'Potwierdzam, że jestem upoważniony(-a) do działania w imieniu {name}.'
  terms: 'Akceptuję {link} w imieniu {name}.'
  dpa: 'Akceptuję {link} w imieniu {name}.'
document:
  terms: 'Warunki korzystania'
  dpa: 'Umowę powierzenia przetwarzania danych'
action:
  review: 'Sprawdź'
  accept: 'Akceptuj'
  cancel: 'Anuluj'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Přijmout smlouvy'
message: 'Je k dispozici nová verze smluv platformy. Zkontroluj ji a přijmi jménem své organizace.'
rule:
  accept: 'Pro pokračování potvrď'
agreement:
  authority: 'Potvrzuji, že jsem oprávněn(a) jednat jménem {name}.'
  terms: 'Přijímám {link} jménem {name}.'
  dpa: 'Přijímám {link} jménem {name}.'
document:
  terms: 'Podmínky užívání'
  dpa: 'Smlouvu o zpracování osobních údajů'
action:
  review: 'Zkontrolovat'
  accept: 'Přijmout'
  cancel: 'Zrušit'
</i18n>
