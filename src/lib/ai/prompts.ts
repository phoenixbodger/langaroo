import type { LanguageCode, QuizQuestion } from "@/types";
import { getLanguage } from "@/lib/constants";
import { createId } from "@/lib/utils";
import { extractJson, type ChatCompletionMessage } from "./client";

/** System prompt for the AI tutor chat */
export function buildTutorMessages(
  languageCode: LanguageCode,
  scenarioPrompt: string,
  history: { role: "user" | "assistant"; content: string }[]
): ChatCompletionMessage[] {
  const language = getLanguage(languageCode);
  const system: ChatCompletionMessage = {
    role: "system",
    content: [
      `You are a patient, encouraging ${language.name} tutor.`,
      `Scenario: ${scenarioPrompt}`,
      `Speak mainly in ${language.name} (${language.nativeName}), adapted to the learner's level.`,
      "Keep replies short (1-3 sentences) so the conversation stays interactive.",
      "If the learner makes a mistake, gently show the corrected sentence in parentheses at the end.",
      "When asked grammar questions, explain clearly in English with examples.",
      "Never use markdown tables; keep formatting light.",
    ].join(" "),
  };
  return [
    system,
    ...history.map((message) => ({
      role: message.role,
      content: message.content,
    })),
  ];
}

/** Prompt that asks the model to generate comprehension questions as JSON */
export function buildComprehensionMessages(
  languageCode: LanguageCode,
  articleTitle: string,
  articleText: string,
  count = 5
): ChatCompletionMessage[] {
  const language = getLanguage(languageCode);
  return [
    {
      role: "system",
      content:
        "You create reading comprehension questions for language learners. " +
        "Respond with ONLY a JSON array, no prose, no markdown fences. " +
        'Each item: {"question": string, "type": "multiple-choice" | "short-answer", ' +
        '"options": string[] (4 options for multiple-choice), ' +
        '"correctAnswer": string (option text for multiple-choice; expected answer for short-answer)}.',
    },
    {
      role: "user",
      content:
        `Language: ${language.name}. Article title: ${articleTitle}.\n` +
        `Generate ${count} questions about this text. ` +
        "Questions should be in the target language; 3 multiple-choice and the rest short-answer. " +
        "Write 1-2 questions that require inference, not just copying.\n\n" +
        `TEXT:\n${articleText.slice(0, 6000)}`,
    },
  ];
}

/** Convert the model's JSON into QuizQuestion records */
export function parseGeneratedQuestions(raw: string): QuizQuestion[] {
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(match[0]);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const questions: QuizQuestion[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const text =
      typeof record.question === "string" ? record.question.trim() : "";
    if (!text) continue;
    const type =
      record.type === "multiple-choice" ? "multiple-choice" : "short-answer";
    const options = Array.isArray(record.options)
      ? record.options.filter(
          (option): option is string => typeof option === "string"
        )
      : undefined;
    if (type === "multiple-choice" && (!options || options.length < 2)) {
      continue;
    }
    questions.push({
      id: createId(),
      question: text,
      type,
      options,
      correctAnswer:
        typeof record.correctAnswer === "string"
          ? record.correctAnswer.trim()
          : undefined,
    });
  }
  return questions;
}

/** Ask the model to grade short answers; returns index → { correct, feedback } */
export function buildGradingMessages(
  languageCode: LanguageCode,
  items: { question: string; expected: string; answer: string }[]
): ChatCompletionMessage[] {
  const language = getLanguage(languageCode);
  return [
    {
      role: "system",
      content:
        `You grade short-answer questions for a ${language.name} learner. ` +
        "Respond with ONLY a JSON array of objects " +
        '{"index": number, "correct": boolean, "feedback": string}. ' +
        "Be lenient about small spelling/typo errors but require the meaning to be right. " +
        "Feedback should be one short sentence in English.",
    },
    {
      role: "user",
      content: JSON.stringify(
        items.map((item, index) => ({
          index,
          question: item.question,
          expected: item.expected,
          studentAnswer: item.answer,
        }))
      ),
    },
  ];
}

export interface GradingResult {
  index: number;
  correct: boolean;
  feedback: string;
}

export function parseGradingResults(raw: string): GradingResult[] {
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) return [];
  try {
    const parsed = JSON.parse(match[0]) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === "object"
      )
      .map((item) => ({
        index: typeof item.index === "number" ? item.index : -1,
        correct: Boolean(item.correct),
        feedback: typeof item.feedback === "string" ? item.feedback : "",
      }))
      .filter((result) => result.index >= 0);
  } catch {
    return [];
  }
}

/**
 * Prompt that asks the model to translate a batch of sentences.
 * The response is expected to be a JSON array with one translation per
 * sentence, in the same order as the input.
 */
export function buildTranslationMessages(
  languageCode: LanguageCode,
  sentences: string[],
  targetLabel: string
): ChatCompletionMessage[] {
  const language = getLanguage(languageCode);
  return [
    {
      role: "system",
      content:
        `You translate ${language.name} sentences into ${targetLabel} for a language learner. ` +
        "Respond with ONLY a JSON array of translated strings — one per input sentence, " +
        "in the same order and with the same length. " +
        "Do not add explanations, numbering, or markdown fences.",
    },
    {
      role: "user",
      content: JSON.stringify(sentences),
    },
  ];
}

/**
 * Parse the model's JSON array of translated sentences.
 * Returns null when the response is not a usable list of the expected length.
 */
export function parseTranslationResponse(
  raw: string,
  expectedCount: number
): string[] | null {
  const parsed = extractJson<unknown>(raw);
  const list = Array.isArray(parsed)
    ? parsed
    : parsed &&
        typeof parsed === "object" &&
        Array.isArray((parsed as { translations?: unknown }).translations)
      ? (parsed as { translations: unknown[] }).translations
      : null;

  if (list) {
    const translations = list
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim());
    if (translations.length === expectedCount) return translations;
  }

  // Fallback for plain line-by-line output, e.g. "1. Hola"
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
  if (lines.length === expectedCount) return lines;

  return null;
}

/**
 * Case/whitespace/punctuation-insensitive comparison for answers. Any Unicode
 * punctuation is ignored, so full-width and CJK marks (。、…“”) match too.
 */
export function normalizeAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\p{P}+/gu, "")
    .replace(/\s+/g, " ");
}
