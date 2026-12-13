import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  groupLanguages as languagesOfGroups,
  languageName,
} from '@inscriva/common/utils';
import {
  LANGUAGE_LEVEL_LABELS,
  languageLevelRank,
  speaksLanguage,
  spokenLanguages,
} from '@inscriva/common/domain/registration';
import {
  LANGUAGE_LEVELS,
  type LanguageLevel,
  type LanguageSkills,
  type Registration,
} from '@inscriva/common/entities';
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

/** How many answered each level for a language, weakest first. */
export interface LanguageLevels {
  language: string;
  name: string;
  segments: LanguageLevelSegment[];
}

/** A language's levels, once per group. */
export interface LanguageLevelsByGroup {
  language: string;
  name: string;
  /** Everyone answering, for the language's heading. */
  speakers: LanguageShare;
  groups: {
    group: string;
    segments: LanguageLevelSegment[];
    /** How many of the group speak it well. */
    speakers: LanguageShare;
  }[];
}

/** People speaking exactly these languages well, and no other asked one. */
export interface LanguageCombination {
  languages: string[];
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
  levels: LanguageLevels[];
  /** The same, per group of the event. */
  levelsByGroup: LanguageLevelsByGroup[];
  /** Most languages first, then the most people; nobody's set left out. */
  combinations: LanguageCombination[];
  /** Those speaking every group language well; see `speaksAll`. */
  bridgeSpeakers: Registration[];
}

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

  /** Whether someone speaks every one of `languages` well. */
  function speaksAll(registration: Registration, languages: string[]): boolean {
    const skills = registration.computedData.languageSkills;
    return (
      languages.length > 0 &&
      languages.every((language) => speaksLanguage(skills, language))
    );
  }

  function segmentsOf(
    people: Registration[],
    language: string,
  ): LanguageLevelSegment[] {
    const counts = new Map<LanguageLevel, number>();
    for (const person of people) {
      const level = person.computedData.languageSkills?.[language];
      if (level) {
        counts.set(level, (counts.get(level) ?? 0) + 1);
      }
    }

    return LANGUAGE_LEVELS.filter((level) => counts.has(level)).map(
      (level) => ({
        level,
        label: levelLabel(level),
        count: counts.get(level) ?? 0,
      }),
    );
  }

  function combinationsOf(
    people: Registration[],
    languages: string[],
  ): LanguageCombination[] {
    const counts = new Map<string, LanguageCombination>();
    for (const person of people) {
      const spoken = spokenLanguages(
        person.computedData.languageSkills,
        languages,
      );
      const key = spoken.join(' ');
      const combination = counts.get(key) ?? { languages: spoken, count: 0 };
      combination.count += 1;
      counts.set(key, combination);
    }

    return [...counts.values()].sort(
      (a, b) =>
        b.languages.length - a.languages.length ||
        b.count - a.count ||
        a.languages.join().localeCompare(b.languages.join()),
    );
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
    const groups = (eventDetailsStore.data?.countries ?? []).map((group) => ({
      group,
      people: answered.filter((person) => groupOf(person) === group),
    }));

    return {
      answered,
      languages,
      speakers: languages.map((language) => shareOf(answered, language)),
      levels: languages.map((language) => ({
        language,
        name: nameOf(language),
        segments: segmentsOf(answered, language),
      })),
      levelsByGroup: languages.map((language) => ({
        language,
        name: nameOf(language),
        speakers: shareOf(answered, language),
        groups: groups.map(({ group, people }) => ({
          group,
          segments: segmentsOf(people, language),
          speakers: shareOf(people, language),
        })),
      })),
      combinations: combinationsOf(answered, languages),
      bridgeSpeakers:
        groupLanguages.value.length > 1
          ? answered.filter((person) => speaksAll(person, groupLanguages.value))
          : [],
    };
  }

  return {
    groupLanguages,
    statistics,
    speaksAll,
    nameOf,
    levelLabel,
    order,
    entries,
    entriesOf,
    bilingual,
  };
}
