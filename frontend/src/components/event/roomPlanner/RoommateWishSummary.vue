<template>
  <div
    v-if="wishes.total > 0"
    class="wish-summary"
    :class="
      wishes.unmet.length > 0
        ? 'wish-summary--attention'
        : 'wish-summary--positive'
    "
    :role="issueCount > 0 ? 'button' : undefined"
    :tabindex="issueCount > 0 ? 0 : undefined"
  >
    <q-icon
      :name="wishes.unmet.length > 0 ? 'people_outline' : 'people'"
      size="16px"
    />
    {{ t('stats.wishes', { met: wishes.met, total: wishes.total }) }}

    <q-menu
      v-if="issueCount > 0"
      anchor="bottom left"
      self="top left"
    >
      <q-list class="wish-summary__list">
        <template v-if="wishes.unmet.length > 0">
          <q-item-label header>
            {{ t('wishIssue.fixable') }}
          </q-item-label>
          <q-item
            v-for="wish in wishes.unmet"
            :key="`${wish.from.id}>${wish.to.id}`"
            v-close-popup
            clickable
            @click="emit('focus', wish.from.id)"
          >
            <q-item-section avatar>
              <q-icon
                :name="WISH_ICONS.unmet"
                :color="WISH_COLORS.unmet"
              />
            </q-item-section>
            <q-item-section>
              <q-item-label class="ellipsis">
                {{ wish.from.name }} → {{ wish.to.name }}
              </q-item-label>
              <q-item-label caption>
                {{
                  t('wishIssue.unmet', {
                    from: context!.roomNameOf(wish.from.id),
                    to: context!.roomNameOf(wish.to.id),
                  })
                }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </template>

        <template v-if="blockedCount > 0">
          <q-separator
            v-if="wishes.unmet.length > 0"
            spaced
          />
          <q-item-label header>
            {{ t('wishIssue.blocked') }}
          </q-item-label>
          <q-item
            v-for="wish in wishes.impossible"
            :key="`${wish.from.id}>${wish.to.id}`"
            v-close-popup
            clickable
            class="wish-summary__blocked"
            @click="emit('focus', wish.from.id)"
          >
            <q-item-section avatar>
              <q-icon
                :name="WISH_ICONS.impossible"
                :color="WISH_COLORS.impossible"
              />
            </q-item-section>
            <q-item-section>
              <q-item-label class="ellipsis">
                {{ wish.from.name }} → {{ wish.to.name }}
              </q-item-label>
              <q-item-label caption>
                {{ t(`wishIssue.constraint.${wish.constraint}`) }}
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item
            v-for="group in wishes.oversizedGroups"
            :key="group[0]!.id"
            v-close-popup
            clickable
            class="wish-summary__blocked"
            @click="emit('focus', group[0]!.id)"
          >
            <q-item-section avatar>
              <q-icon
                name="groups"
                :color="WISH_COLORS.impossible"
              />
            </q-item-section>
            <q-item-section>
              <q-item-label class="ellipsis">
                {{ group.map((p) => p.name).join(', ') }}
              </q-item-label>
              <q-item-label caption>
                {{
                  t('wishIssue.constraint.room', {
                    count: group.length,
                    beds: largestRoom,
                  })
                }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </template>
      </q-list>
    </q-menu>
  </div>
</template>

<script lang="ts" setup>
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  ROOMMATE_WISHES,
  WISH_COLORS,
  WISH_ICONS,
  type RoommateWishes,
} from '@/components/event/roomPlanner/roommateWishes';

const { largestRoom } = defineProps<{
  largestRoom: number;
}>();

const emit = defineEmits<{
  (e: 'focus', registrationId: string): void;
}>();

const { t } = useI18n();
const context = inject(ROOMMATE_WISHES);

const wishes = computed<RoommateWishes>(() => context!.wishes.value);

const blockedCount = computed<number>(
  () => wishes.value.impossible.length + wishes.value.oversizedGroups.length,
);

const issueCount = computed<number>(
  () => wishes.value.unmet.length + blockedCount.value,
);
</script>

<style scoped>
.wish-summary {
  display: inline-flex;
  align-items: center;
  gap: 6px;

  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--md3-outline-variant);
  border-radius: 8px;

  color: var(--md3-on-surface-variant);

  font-size: 13px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.wish-summary[role='button'] {
  cursor: pointer;
}

.wish-summary--attention {
  border-color: transparent;

  background: var(--md3-warning-container);
  color: var(--md3-on-warning-container);
}

.wish-summary--positive {
  color: var(--md3-positive);
}

.wish-summary__list {
  width: min(360px, calc(100vw - 32px));
  max-height: 400px;
  overflow-x: hidden;
  overflow-y: auto;
}

.wish-summary__list .q-item__label--caption {
  margin-top: 2px;
}

.wish-summary__blocked {
  color: var(--md3-on-surface-variant);
}
</style>

<i18n lang="yaml" locale="en">
stats:
  wishes: '{met} of {total} wishes met'
wishIssue:
  fixable: 'Can be met by moving someone'
  blocked: 'Not possible'
  unmet: 'In {from} and {to}'
  constraint:
    gender: 'Different genders'
    role: 'Participant and staff'
    room: 'Group of {count}, the largest room has {beds} beds'
</i18n>

<i18n lang="yaml" locale="de">
stats:
  wishes: '{met} von {total} Wünschen erfüllt'
wishIssue:
  fixable: 'Durch Umziehen erfüllbar'
  blocked: 'Nicht möglich'
  unmet: 'In {from} und {to}'
  constraint:
    gender: 'Unterschiedliche Geschlechter'
    role: 'Teilnehmende und Betreuende'
    room: 'Gruppe von {count}, das größte Zimmer hat {beds} Betten'
</i18n>

<i18n lang="yaml" locale="fr">
stats:
  wishes: '{met} souhaits sur {total} respectés'
wishIssue:
  fixable: "Réalisable en déplaçant quelqu'un"
  blocked: 'Impossible'
  unmet: 'Dans {from} et {to}'
  constraint:
    gender: 'Genres différents'
    role: 'Participant et encadrant'
    room: 'Groupe de {count}, la plus grande chambre a {beds} lits'
</i18n>

<i18n lang="yaml" locale="pl">
stats:
  wishes: 'Spełnione życzenia: {met} z {total}'
wishIssue:
  fixable: 'Do spełnienia przez przeniesienie kogoś'
  blocked: 'Niemożliwe'
  unmet: 'W {from} i {to}'
  constraint:
    gender: 'Różne płcie'
    role: 'Uczestnik i kadra'
    room: 'Grupa {count} osób, największy pokój ma {beds} łóżek'
</i18n>

<i18n lang="yaml" locale="cs">
stats:
  wishes: 'Splněno {met} z {total} přání'
wishIssue:
  fixable: 'Splnitelné přestěhováním'
  blocked: 'Není možné'
  unmet: 'V pokojích {from} a {to}'
  constraint:
    gender: 'Různá pohlaví'
    role: 'Účastník a vedoucí'
    room: 'Skupina {count} osob, největší pokoj má {beds} lůžek'
</i18n>
