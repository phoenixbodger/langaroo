import type { ExerciseType, LanguageCode, LessonExercise } from "@/types";
import { getLanguage } from "@/lib/constants";
import { createId } from "@/lib/utils";
import type { ChatCompletionMessage } from "./client";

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

export function parseGeneratedExercises(raw: string): LessonExercise[] {
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(match[0]);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const exercises: LessonExercise[] = [];
  for (const item of parsed) {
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
