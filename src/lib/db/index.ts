import Dexie, { type Table } from "dexie";
import type {
  Article,
  ChatSession,
  ComprehensionQuiz,
  GrammarReview,
  LessonProgress,
  PhoneticCacheEntry,
  Reference,
  TranslationCacheEntry,
  VocabularyList,
  VocabularySentence,
  VocabularyWord,
} from "@/types";

/**
 * Langaroo's local-only database. Everything lives in the browser's IndexedDB,
 * so the app works fully offline and needs no backend.
 */
export class LangarooDB extends Dexie {
  articles!: Table<Article, string>;
  vocabularyLists!: Table<VocabularyList, string>;
  vocabularyWords!: Table<VocabularyWord, string>;
  vocabularySentences!: Table<VocabularySentence, string>;
  references!: Table<Reference, string>;
  lessonProgress!: Table<LessonProgress, string>;
  chatSessions!: Table<ChatSession, string>;
  comprehensionQuizzes!: Table<ComprehensionQuiz, string>;
  grammarReviews!: Table<GrammarReview, string>;
  phoneticCache!: Table<PhoneticCacheEntry, string>;
  translationCache!: Table<TranslationCacheEntry, string>;

  constructor() {
    super("langaroo");
    this.version(1).stores({
      articles: "id, language, title, createdAt, updatedAt, *tags",
      vocabularyLists: "id, language, name, createdAt",
      vocabularyWords: "id, listId, language, term, createdAt",
      references: "id, language, category, title",
      lessonProgress: "lessonId, lastAttemptAt",
      chatSessions: "id, language, updatedAt",
      comprehensionQuizzes: "id, articleId, language, createdAt",
      phoneticCache: "key, createdAt",
    });
    this.version(2).stores({
      translationCache: "key, createdAt",
    });
    this.version(3).stores({
      grammarReviews: "id, articleId, language, createdAt",
    });
    this.version(4).stores({
      vocabularySentences: "id, listId, language, createdAt",
    });
  }
}

export const db = new LangarooDB();
