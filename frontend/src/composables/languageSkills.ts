import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Registration } from '@inscriva/common/entities';
import {
  groupLanguages as languagesOfGroups,
  LANGUAGE_LEVEL_LABELS,
  LANGUAGE_LEVELS,
  languageLevelRank,
  languageName,
  speaksLanguage,
  spokenLanguages,
  type LanguageLevel,
  type LanguageSkills,
} from '@inscriva/common/utils';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useObjectTranslation } from '@/composables/objectTranslation';

export interface LanguageSkillEntry {
  language: string;
  name: string;
  level: LanguageLevel;
  label: string;
  /** 0 for none to 4 for native. */
  rank: number;
}

/** A share of people: `count` of `total`. */
export interface LanguageShare {
  language: string;
  name: string;
  count: number;
  total: number;
  share: number;
}

export interface LanguageLevelSegment {
  level: LanguageLevel;
  label: string;
  count: number;
}

export interface LanguageStatistics {
  /** Those who answered the question. */
  answered: Registration[];
  /** Every language anyone was asked, the groups' first. */
  languages: string[];
  /** Per language, how many speak it well enough to talk. */
  speakers: LanguageShare[];
  /** Per language, how many answered each level. */
  levels: {
    language: string;
    name: string;
    segments: LanguageLevelSegment[];
  }[];
  /** Those speaking two or more group languages well; see `bilingual`. */
  bridgeSpeakers: Registration[];
  /** Per group, the share speaking each language well. */
  groups: { group: string; cells: LanguageShare[] }[];
}

/** From this share on, the group table marks a language as spoken in a group. */
export const COMMON_SHARE = 0.5;

/**
 * Language skills as answered, read against the event's groups. A group's
 * language only orders and selects what is shown — it is never taken as
 * anyone's answer.
 */
export function useLanguageSkills() {
  const eventDetailsStore = useEventDetailsStore();
  const { locale } = useI18n({ useScope: 'global' });
  const { to } = useObjectTranslation();

  /** The languages of the event's groups, in the groups' order. */
  const groupLanguages = computed<string[]>(() =>
    languagesOfGroups(eventDetailsStore.data?.countries ?? []),
  );

  const nameOf = (language: string): string =>
    languageName(language, locale.value);

  const levelLabel = (level: LanguageLevel): string =>
    to(LANGUAGE_LEVEL_LABELS[level]);

  /** The group languages first, in their order, then the others by name. */
  function order(languages: string[]): string[] {
    const own = (language: string) => groupLanguages.value.indexOf(language);

    return [...languages].sort((a, b) => {
      const [ownA, ownB] = [own(a), own(b)];
      if (ownA >= 0 || ownB >= 0) {
        return (ownA < 0 ? Infinity : ownA) - (ownB < 0 ? Infinity : ownB);
      }
      return nameOf(a).localeCompare(nameOf(b), locale.value);
    });
  }

  function entries(registration: Registration): LanguageSkillEntry[] {
    return entriesOf(registration.computedData.languageSkills);
  }

  /** Each language with its level, ordered as `order` does. */
  function entriesOf(
    value: LanguageSkills | null | undefined,
  ): LanguageSkillEntry[] {
    const skills = value ?? {};

    return order(Object.keys(skills)).flatMap((language) => {
      const level = skills[language];
      return level
        ? [
            {
              language,
              name: nameOf(language),
              level,
              label: levelLabel(level),
              rank: languageLevelRank(level),
            },
          ]
        : [];
    });
  }

  /**
   * Speaks at least two of the groups' languages well enough to talk: a
   * bridge between groups. Never where the groups share one language.
   */
  function bilingual(registration: Registration): boolean {
    return (
      groupLanguages.value.length > 1 &&
      spokenLanguages(
        registration.computedData.languageSkills,
        groupLanguages.value,
      ).length > 1
    );
  }

  function shareOf(people: Registration[], language: string): LanguageShare {
    const count = people.filter((person) =>
      speaksLanguage(person.computedData.languageSkills, language),
    ).length;

    return {
      language,
      name: nameOf(language),
      count,
      total: people.length,
      share: people.length > 0 ? count / people.length : 0,
    };
  }

  /**
   * What `people` answered, counted per language and per group. Plain values,
   * so a caller computes it once per change of its people.
   */
  function statistics(
    people: Registration[],
    groupOf: (registration: Registration) => string | undefined,
  ): LanguageStatistics {
    const answered = people.filter(
      (person) => !!person.computedData.languageSkills,
    );
    const languages = order([
      ...new Set(
        answered.flatMap((person) =>
          Object.keys(person.computedData.languageSkills ?? {}),
        ),
      ),
    ]);

    const levels = languages.map((language) => {
      const counts = new Map<LanguageLevel, number>();
      for (const person of answered) {
        const level = person.computedData.languageSkills?.[language];
        if (level) {
          counts.set(level, (counts.get(level) ?? 0) + 1);
        }
      }

      return {
        language,
        name: nameOf(language),
        segments: LANGUAGE_LEVELS.filter((level) => counts.has(level)).map(
          (level) => ({
            level,
            label: levelLabel(level),
            count: counts.get(level) ?? 0,
          }),
        ),
      };
    });

    const groups = (eventDetailsStore.data?.countries ?? []).map((group) => {
      const inGroup = answered.filter((person) => groupOf(person) === group);
      return {
        group,
        cells: languages.map((language) => shareOf(inGroup, language)),
      };
    });

    return {
      answered,
      languages,
      speakers: languages.map((language) => shareOf(answered, language)),
      levels,
      bridgeSpeakers: answered.filter(bilingual),
      groups,
    };
  }

  return {
    groupLanguages,
    statistics,
    nameOf,
    levelLabel,
    order,
    entries,
    entriesOf,
    bilingual,
  };
}
