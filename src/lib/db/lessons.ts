import { db } from "./index";
import type {
  ChatMessage,
  ChatSession,
  ComprehensionQuiz,
  GrammarReview,
  LanguageCode,
  LessonProgress,
} from "@/types";
import { createId } from "@/lib/utils";

/* --------------------------- Lesson progress --------------------------- */

export async function getLessonProgress(
  lessonId: string
): Promise<LessonProgress | undefined> {
  return db.lessonProgress.get(lessonId);
}

export async function listLessonProgress(): Promise<LessonProgress[]> {
  return db.lessonProgress.toArray();
}

export async function saveLessonProgress(
  lessonId: string,
  score: number
): Promise<LessonProgress> {
  const existing = await db.lessonProgress.get(lessonId);
  const progress: LessonProgress = {
    lessonId,
    completed: score >= 60,
    score: Math.max(score, existing?.score ?? 0),
    attempts: (existing?.attempts ?? 0) + 1,
    lastAttemptAt: Date.now(),
  };
  await db.lessonProgress.put(progress);
  return progress;
}

/* ----------------------------- Chat sessions --------------------------- */

export async function listChatSessions(
  language?: LanguageCode
): Promise<ChatSession[]> {
  const all = language
    ? await db.chatSessions.where("language").equals(language).toArray()
    : await db.chatSessions.toArray();
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getChatSession(
  id: string
): Promise<ChatSession | undefined> {
  return db.chatSessions.get(id);
}

export async function createChatSession(input: {
  language: LanguageCode;
  scenario: string;
  title?: string;
}): Promise<ChatSession> {
  const now = Date.now();
  const session: ChatSession = {
    id: createId(),
    language: input.language,
    scenario: input.scenario,
    title: input.title ?? "New conversation",
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
  await db.chatSessions.add(session);
  return session;
}

export async function appendChatMessage(
  sessionId: string,
  message: Omit<ChatMessage, "id" | "createdAt">
): Promise<ChatMessage | undefined> {
  const session = await db.chatSessions.get(sessionId);
  if (!session) return undefined;
  const entry: ChatMessage = {
    ...message,
    id: createId(),
    createdAt: Date.now(),
  };
  const updated: ChatSession = {
    ...session,
    messages: [...session.messages, entry],
    updatedAt: Date.now(),
  };
  await db.chatSessions.put(updated);
  return entry;
}

export async function updateChatSessionTitle(
  sessionId: string,
  title: string
): Promise<void> {
  const session = await db.chatSessions.get(sessionId);
  if (!session) return;
  await db.chatSessions.put({ ...session, title, updatedAt: Date.now() });
}

export async function deleteChatSession(id: string): Promise<void> {
  await db.chatSessions.delete(id);
}

/* -------------------------- Comprehension quizzes ---------------------- */

export async function listQuizzes(
  articleId?: string
): Promise<ComprehensionQuiz[]> {
  const all = articleId
    ? await db.comprehensionQuizzes
        .where("articleId")
        .equals(articleId)
        .toArray()
    : await db.comprehensionQuizzes.toArray();
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getQuiz(
  id: string
): Promise<ComprehensionQuiz | undefined> {
  return db.comprehensionQuizzes.get(id);
}

export async function saveQuiz(
  quiz: Omit<ComprehensionQuiz, "id" | "createdAt">
): Promise<ComprehensionQuiz> {
  const record: ComprehensionQuiz = {
    ...quiz,
    id: createId(),
    createdAt: Date.now(),
  };
  await db.comprehensionQuizzes.add(record);
  return record;
}

export async function updateQuiz(
  id: string,
  patch: Partial<ComprehensionQuiz>
): Promise<ComprehensionQuiz | undefined> {
  const existing = await db.comprehensionQuizzes.get(id);
  if (!existing) return undefined;
  const updated: ComprehensionQuiz = { ...existing, ...patch, id: existing.id };
  await db.comprehensionQuizzes.put(updated);
  return updated;
}

export async function deleteQuiz(id: string): Promise<void> {
  await db.comprehensionQuizzes.delete(id);
}

/* --------------------------- Grammar reviews --------------------------- */

export async function listGrammarReviews(
  articleId?: string
): Promise<GrammarReview[]> {
  const all = articleId
    ? await db.grammarReviews.where("articleId").equals(articleId).toArray()
    : await db.grammarReviews.toArray();
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getGrammarReview(
  id: string
): Promise<GrammarReview | undefined> {
  return db.grammarReviews.get(id);
}

export async function saveGrammarReview(
  review: Omit<GrammarReview, "id" | "createdAt">
): Promise<GrammarReview> {
  const record: GrammarReview = {
    ...review,
    id: createId(),
    createdAt: Date.now(),
  };
  await db.grammarReviews.add(record);
  return record;
}

export async function deleteGrammarReview(id: string): Promise<void> {
  await db.grammarReviews.delete(id);
}
