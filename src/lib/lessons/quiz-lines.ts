import type { TextConverter } from "@/lib/lessons/answers";
import type { QuizQuestion } from "@/types";

export type QuizLineKind = "question" | "option" | "answer" | "feedback";

/** One translatable line of a comprehension question */
export interface QuizLine {
  kind: QuizLineKind;
  /** Unique within a question: "question", "option:0", "answer", "feedback" */
  key: string;
  text: string;
}

export interface QuizLinesOptions {
  /** Include the expected-answer line (shown after grading) */
  includeAnswer?: boolean;
  /** Include the AI feedback line (shown after grading) */
  includeFeedback?: boolean;
}

/** A line ready for the translation hook, keyed by question and line */
export interface RequestedQuizLine extends QuizLine {
  /** `${questionId}:${key}`, unique across the quiz */
  id: string;
  questionId: string;
}

/**
 * Ordered translatable lines of one question, with the display converter
 * (Simplified/Traditional Chinese) already applied so the translation cache
 * matches the text the learner sees. Blank lines are dropped.
 */
export function buildQuizLines(
  question: QuizQuestion,
  convert: TextConverter,
  { includeAnswer = false, includeFeedback = false }: QuizLinesOptions = {}
): QuizLine[] {
  const lines: QuizLine[] = [
    { kind: "question", key: "question", text: convert(question.question) },
  ];
  question.options?.forEach((option, index) => {
    lines.push({
      kind: "option",
      key: `option:${index}`,
      text: convert(option),
    });
  });
  if (includeAnswer && question.correctAnswer) {
    lines.push({
      kind: "answer",
      key: "answer",
      text: convert(question.correctAnswer),
    });
  }
  if (includeFeedback && question.feedback) {
    lines.push({
      kind: "feedback",
      key: "feedback",
      text: convert(question.feedback),
    });
  }
  return lines.filter((line) => line.text.trim().length > 0);
}

/**
 * Flatten the lines of every requested question into one list for a single
 * translation request. Preserves question order and line order.
 */
export function collectQuizLines(
  questions: QuizQuestion[],
  isRequested: (questionId: string) => boolean,
  convert: TextConverter,
  options: QuizLinesOptions = {}
): RequestedQuizLine[] {
  const collected: RequestedQuizLine[] = [];
  for (const question of questions) {
    if (!isRequested(question.id)) continue;
    for (const line of buildQuizLines(question, convert, options)) {
      collected.push({
        ...line,
        id: `${question.id}:${line.key}`,
        questionId: question.id,
      });
    }
  }
  return collected;
}
