import type { GrammarLesson, LanguageCode } from "@/types";
import { ES_FR_LESSONS } from "./es-fr";
import { IT_PT_LESSONS } from "./it-pt";
import { ZH_JA_LESSONS } from "./zh-ja";
import { KO_AR_LESSONS } from "./ko-ar";
import { HI_EL_LESSONS } from "./hi-el";
import { RU_UK_LESSONS } from "./ru-uk";

/** Static grammar lessons bundled with the app */
export const GRAMMAR_LESSONS: GrammarLesson[] = [
  ...ES_FR_LESSONS,
  ...IT_PT_LESSONS,
  ...ZH_JA_LESSONS,
  ...KO_AR_LESSONS,
  ...HI_EL_LESSONS,
  ...RU_UK_LESSONS,
];

export function getLessonsForLanguage(
  language: LanguageCode
): GrammarLesson[] {
  return GRAMMAR_LESSONS.filter((lesson) => lesson.language === language);
}

export function getLessonById(id: string): GrammarLesson | undefined {
  return GRAMMAR_LESSONS.find((lesson) => lesson.id === id);
}
