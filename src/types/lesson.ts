import type { LanguageCode } from "./language";

export type LessonCategory = "grammar" | "chat" | "comprehension";

export type LessonLevel = "beginner" | "intermediate" | "advanced";

export type ExerciseType =
  | "multiple-choice"
  | "fill-blank"
  | "reorder"
  | "translate";

export interface LessonExercise {
  id: string;
  type: ExerciseType;
  /** Instruction shown to the learner */
  prompt: string;
  /** Choices for multiple-choice; items to order for reorder */
  options?: string[];
  /** Correct answer (text), or the correct ordering joined by spaces */
  answer: string;
  explanation?: string;
}

export interface GrammarLesson {
  /** URL-safe slug, also the progress key */
  id: string;
  language: LanguageCode;
  title: string;
  level: LessonLevel;
  summary: string;
  /** Markdown explanation of the grammar point */
  content: string;
  exercises: LessonExercise[];
}

export interface LessonProgress {
  lessonId: string;
  completed: boolean;
  /** Best score in percent, 0-100 */
  score: number;
  attempts: number;
  lastAttemptAt: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
}

export interface ChatSession {
  id: string;
  language: LanguageCode;
  title: string;
  /** Conversation scenario preset (e.g. "free-talk", "ordering-food") */
  scenario: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface QuizQuestion {
  id: string;
  type: "multiple-choice" | "short-answer";
  question: string;
  options?: string[];
  correctAnswer?: string;
  userAnswer?: string;
  isCorrect?: boolean;
  feedback?: string;
}

/**
 * A grammar review generated from one of the user's articles: an explanation
 * of the grammar points found in the text plus practice exercises.
 */
export interface GrammarReview {
  id: string;
  articleId: string;
  language: LanguageCode;
  /** One-paragraph overview shown under the heading */
  summary: string;
  /** Markdown explanation of the grammar points found in the article */
  content: string;
  exercises: LessonExercise[];
  createdAt: number;
}

export interface ComprehensionQuiz {
  id: string;
  articleId: string;
  language: LanguageCode;
  questions: QuizQuestion[];
  createdAt: number;
  completedAt?: number;
  score?: number;
}
