import { db } from "./index";
import type {
  Article,
  ChatSession,
  ComprehensionQuiz,
  GrammarReview,
  LessonProgress,
  Reference,
  VocabularyList,
  VocabularySentence,
  VocabularyWord,
} from "@/types";

export const BACKUP_VERSION = 1;

export interface BackupCollections {
  articles: Article[];
  vocabularyLists: VocabularyList[];
  vocabularyWords: VocabularyWord[];
  vocabularySentences: VocabularySentence[];
  references: Reference[];
  lessonProgress: LessonProgress[];
  chatSessions: ChatSession[];
  comprehensionQuizzes: ComprehensionQuiz[];
  grammarReviews: GrammarReview[];
}

export interface LangarooBackup {
  app: "langaroo";
  version: number;
  exportedAt: string;
  counts: Record<keyof BackupCollections, number>;
  data: BackupCollections;
}

/** Read every user collection from IndexedDB into a serializable backup */
export async function exportBackup(): Promise<LangarooBackup> {
  const [
    articles,
    vocabularyLists,
    vocabularyWords,
    vocabularySentences,
    references,
    lessonProgress,
    chatSessions,
    comprehensionQuizzes,
    grammarReviews,
  ] = await Promise.all([
    db.articles.toArray(),
    db.vocabularyLists.toArray(),
    db.vocabularyWords.toArray(),
    db.vocabularySentences.toArray(),
    db.references.toArray(),
    db.lessonProgress.toArray(),
    db.chatSessions.toArray(),
    db.comprehensionQuizzes.toArray(),
    db.grammarReviews.toArray(),
  ]);

  const data: BackupCollections = {
    articles,
    vocabularyLists,
    vocabularyWords,
    vocabularySentences,
    // Built-in references ship with the app; only user notes are backed up
    references: references.filter((reference) => !reference.isBuiltIn),
    lessonProgress,
    chatSessions,
    comprehensionQuizzes,
    grammarReviews,
  };

  const counts = Object.fromEntries(
    Object.entries(data).map(([name, records]) => [name, records.length])
  ) as Record<keyof BackupCollections, number>;

  return {
    app: "langaroo",
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    counts,
    data,
  };
}

export function backupFilename(date = new Date()): string {
  const stamp = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
  return `langaroo-backup-${stamp}.json`;
}

/** Trigger a browser download of the backup JSON */
export function downloadBackup(backup: LangarooBackup): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = backupFilename();
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export type ImportSummary = Partial<Record<keyof BackupCollections, number>>;

function validRecords<T>(value: unknown, keyField: string): T[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter(
    (item): item is T =>
      Boolean(item) &&
      typeof item === "object" &&
      typeof (item as Record<string, unknown>)[keyField] === "string"
  );
}

/**
 * Merge a backup file into the local database. Records are inserted or
 * replaced by id; existing records that are not in the backup are kept.
 */
export async function importBackup(input: unknown): Promise<ImportSummary> {
  if (!input || typeof input !== "object") {
    throw new Error("Invalid backup file.");
  }
  const file = input as Partial<LangarooBackup>;
  if (file.app !== "langaroo" || !file.data || typeof file.data !== "object") {
    throw new Error("This file is not a Langaroo backup.");
  }
  const data = file.data as unknown as Record<string, unknown>;
  const summary: ImportSummary = {};

  const articles = validRecords<Article>(data.articles, "id");
  if (articles) {
    await db.articles.bulkPut(articles);
    summary.articles = articles.length;
  }

  const lists = validRecords<VocabularyList>(data.vocabularyLists, "id");
  if (lists) {
    await db.vocabularyLists.bulkPut(lists);
    summary.vocabularyLists = lists.length;
  }

  const words = validRecords<VocabularyWord>(data.vocabularyWords, "id");
  if (words) {
    await db.vocabularyWords.bulkPut(words);
    summary.vocabularyWords = words.length;
  }

  const sentences = validRecords<VocabularySentence>(
    data.vocabularySentences,
    "id"
  );
  if (sentences) {
    await db.vocabularySentences.bulkPut(sentences);
    summary.vocabularySentences = sentences.length;
  }

  const references = validRecords<Reference>(data.references, "id");
  if (references) {
    // Never import records flagged as built-in
    const userReferences = references.map((reference) => ({
      ...reference,
      isBuiltIn: false,
    }));
    await db.references.bulkPut(userReferences);
    summary.references = userReferences.length;
  }

  const progress = validRecords<LessonProgress>(
    data.lessonProgress,
    "lessonId"
  );
  if (progress) {
    await db.lessonProgress.bulkPut(progress);
    summary.lessonProgress = progress.length;
  }

  const sessions = validRecords<ChatSession>(data.chatSessions, "id");
  if (sessions) {
    await db.chatSessions.bulkPut(sessions);
    summary.chatSessions = sessions.length;
  }

  const quizzes = validRecords<ComprehensionQuiz>(
    data.comprehensionQuizzes,
    "id"
  );
  if (quizzes) {
    await db.comprehensionQuizzes.bulkPut(quizzes);
    summary.comprehensionQuizzes = quizzes.length;
  }

  const reviews = validRecords<GrammarReview>(data.grammarReviews, "id");
  if (reviews) {
    await db.grammarReviews.bulkPut(reviews);
    summary.grammarReviews = reviews.length;
  }

  return summary;
}
