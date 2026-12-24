import type { LanguageCode } from "./language";

/**
 * A unit of text paired with its phonetic representation.
 * - Word-based scripts (fr, es, ru, ...): one run per word/punctuation.
 * - Character-based scripts (zh, ja, ko): one run per character or morpheme.
 */
export interface PhoneticRun {
  /** Original text */
  text: string;
  /** Phonetic notation; empty string when there is nothing to show */
  phonetic: string;
  /** True when the run is a transliterable unit (word/character) */
  isWord: boolean;
}

export interface PhoneticsResult {
  language: LanguageCode;
  runs: PhoneticRun[];
  /** Granularity of the runs, used for UI hints */
  granularity: "word" | "character";
}

/** Cached phonetics for an article's content */
export interface PhoneticCacheEntry {
  /** `${language}:v${version}:${simpleHash(content)}` */
  key: string;
  runs: PhoneticRun[];
  createdAt: number;
}

export interface PhoneticsProvider {
  language: LanguageCode;
  /** Label of the notation, e.g. "Pinyin", "Furigana / Rōmaji", "IPA" */
  label: string;
  granularity: "word" | "character";
  /** Convert text into phonetics. Resolves synchronously for table-based languages. */
  convert(text: string): Promise<PhoneticsResult>;
}
