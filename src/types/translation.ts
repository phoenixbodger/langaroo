import type { LanguageCode } from "./language";

/** Which translation backend the reader should use */
export type TranslationEngine = "auto" | "azure" | "ai" | "on-device";

/** Source language for translation; "auto" follows the article language */
export type TranslationSourceLanguage = LanguageCode | "auto";

/** Cached AI translation for a single sentence */
export interface TranslationCacheEntry {
  /** `${language}:${target}:${simpleHash(sentence)}` */
  key: string;
  translation: string;
  createdAt: number;
}

/** A language the reader can translate into */
export interface TranslationTarget {
  /** Short code, e.g. "en" */
  code: string;
  /** English label shown in selectors and prompts */
  label: string;
}
