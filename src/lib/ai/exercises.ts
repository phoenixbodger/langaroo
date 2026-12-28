import type { ExerciseType, LanguageCode, LessonExercise } from "@/types";
import { getLanguage } from "@/lib/constants";
import { createId } from "@/lib/utils";
import { extractJson, type ChatCompletionMessage } from "./client";

/** Prompt for AI-generated grammar exercises on a chosen topic */
export function buildExerciseMessages(
  languageCode: LanguageCode,
  topic: string,
  level: string,
  count = 4
): ChatCompletionMessage[] {
  const language = getLanguage(languageCode);
  return [
    {
      role: "system",
      content:
        "You create grammar exercises for language learners. Respond with ONLY a JSON array. " +
        'Each item: {"type": "multiple-choice" | "fill-blank" | "translate", ' +
        '"prompt": string, "options": string[] (only for multiple-choice, 3-4 options), ' +
        '"answer": string (the exact correct option or answer text), ' +
        '"explanation": string (short English explanation)}.',
    },
    {
      role: "user",
      content:
        `Language: ${language.name}. Level: ${level}. Topic: ${topic}. ` +
        `Create ${count} exercises: 2 multiple-choice and the rest fill-blank or translate. ` +
        "Instructions in the prompt must be clear; use simple, natural example sentences.",
    },
  ];
}

const ALLOWED_TYPES: ExerciseType[] = [
  "multiple-choice",
  "fill-blank",
  "translate",
  "reorder",
];

/** Convert a model's list of exercise objects into LessonExercise records */
export function parseExerciseItems(list: unknown): LessonExercise[] {
  if (!Array.isArray(list)) return [];
  const exercises: LessonExercise[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const prompt = typeof record.prompt === "string" ? record.prompt.trim() : "";
    const answer = typeof record.answer === "string" ? record.answer.trim() : "";
    if (!prompt || !answer) continue;
    const type = ALLOWED_TYPES.includes(record.type as ExerciseType)
      ? (record.type as ExerciseType)
      : "multiple-choice";
    const options = Array.isArray(record.options)
      ? record.options.filter(
          (option): option is string => typeof option === "string"
        )
      : undefined;
    exercises.push({
      id: createId(),
      type,
      prompt,
      options: type === "multiple-choice" ? options : undefined,
      answer,
      explanation:
        typeof record.explanation === "string"
          ? record.explanation
          : undefined,
    });
  }
  return exercises;
}

export function parseGeneratedExercises(raw: string): LessonExercise[] {
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(match[0]);
  } catch {
    return [];
  }
  return parseExerciseItems(parsed);
}

/**
 * Prompt that asks the model to review the grammar of an article: a short
 * explanation of the grammar points used in the text plus practice exercises
 * on those points.
 */
export function buildArticleGrammarMessages(
  languageCode: LanguageCode,
  articleTitle: string,
  articleText: string,
  count = 6,
  explanationLabel = "English"
): ChatCompletionMessage[] {
  const language = getLanguage(languageCode);
  return [
    {
      role: "system",
      content:
        `You review the grammar of ${language.name} texts for language learners. ` +
        "Respond with ONLY a JSON object, no prose, no markdown fences: " +
        '{"summary": string, "content": string, "exercises": [...]}. ' +
        '"summary" is one short sentence describing what the review covers. ' +
        '"content" is a Markdown explanation with 2-3 "##" sections; each section names one ' +
        "grammar point that actually appears in the text, quotes the sentence where it appears, " +
        `and explains it clearly in ${explanationLabel}. ` +
        'Each exercise item: {"type": "multiple-choice" | "fill-blank" | "translate", ' +
        '"prompt": string, "options": string[] (only for multiple-choice, 3-4 options), ' +
        '"answer": string (the exact correct option or answer text), ' +
        '"explanation": string (short explanation in ' +
        `${explanationLabel})}. ` +
        "Keep the explanation and exercise instructions light on formatting.",
    },
    {
      role: "user",
      content:
        `Language: ${language.name}. Article title: ${articleTitle}. ` +
        "Match the difficulty of the article text. " +
        `Write a grammar review of this text and create ${count} exercises ` +
        "(2 multiple-choice and the rest fill-blank or translate) that practise the " +
        "same grammar points. Use simple, natural example sentences.\n\n" +
        `TEXT:\n${articleText.slice(0, 6000)}`,
    },
  ];
}

export interface GeneratedGrammarReview {
  summary: string;
  content: string;
  exercises: LessonExercise[];
}

/**
 * Parse the model's grammar review response. Accepts either the JSON object
 * shape ({ summary, content, exercises }) or a bare array of exercises.
 * Returns null when the response has neither an explanation nor exercises.
 */
export function parseGeneratedGrammarReview(
  raw: string
): GeneratedGrammarReview | null {
  const parsed = extractJson<unknown>(raw);
  if (!parsed) return null;

  if (Array.isArray(parsed)) {
    const exercises = parseExerciseItems(parsed);
    if (exercises.length === 0) return null;
    return { summary: "", content: "", exercises };
  }

  if (typeof parsed !== "object") return null;
  const record = parsed as Record<string, unknown>;
  const summary =
    typeof record.summary === "string" ? record.summary.trim() : "";
  const content =
    typeof record.content === "string" ? record.content.trim() : "";
  const exercises = parseExerciseItems(record.exercises);
  if (!content && exercises.length === 0) return null;
  return { summary, content, exercises };
}
