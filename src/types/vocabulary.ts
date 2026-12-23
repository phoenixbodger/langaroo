import type { LanguageCode } from "./language";

export interface VocabularyList {
  id: string;
  name: string;
  language: LanguageCode;
  description?: string;
  createdAt: number;
  updatedAt: number;
}

export type VocabularyListInput = Omit<
  VocabularyList,
  "id" | "createdAt" | "updatedAt"
>;

/** SM-2 spaced repetition state for a single word */
export interface SrsData {
  /** Epoch ms when the word is next due */
  due: number;
  /** Current review interval in days */
  interval: number;
  /** SM-2 ease factor, starts at 2.5 */
  easeFactor: number;
  /** Number of consecutive successful reviews */
  repetitions: number;
  /** Number of times the word was forgotten */
  lapses: number;
}

export interface VocabularyWord {
  id: string;
  listId: string;
  language: LanguageCode;
  term: string;
  definition: string;
  example?: string;
  exampleTranslation?: string;
  /** Phonetic notation (IPA, pinyin, romanization, ...) */
  phonetics?: string;
  notes?: string;
  tags: string[];
  srs: SrsData;
  createdAt: number;
  updatedAt: number;
}

export type VocabularyWordInput = Omit<
  VocabularyWord,
  "id" | "srs" | "createdAt" | "updatedAt"
> & {
  srs?: Partial<SrsData>;
};

/** Grade given by the user during a study session */
export type SrsGrade = "again" | "hard" | "good" | "easy";
