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

/**
 * A practice sentence written by the AI from the words of a list. Sentences
 * are stored per list and accumulate when more are generated.
 */
export interface VocabularySentence {
  id: string;
  listId: string;
  language: LanguageCode;
  /** The sentence in the target language */
  text: string;
  /** Translation of the sentence into the user's translation language */
  translation?: string;
  /** List words that appear in this sentence */
  terms: string[];
  createdAt: number;
  updatedAt: number;
}

export type VocabularySentenceInput = Omit<
  VocabularySentence,
  "id" | "createdAt" | "updatedAt"
>;

/** Grade given by the user during a study session */
export type SrsGrade = "again" | "hard" | "good" | "easy";
