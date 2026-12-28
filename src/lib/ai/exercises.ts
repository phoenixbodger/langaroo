import type { ExerciseType, LanguageCode, LessonExercise } from "@/types";
import { getLanguage } from "@/lib/constants";
import { createId } from "@/lib/utils";
import { extractJson, type ChatCompletionMessage } from "./client";
import { normalizeAnswer } from "./prompts";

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

/** Fewer options than this make a multiple-choice exercise unusable */
const MIN_CHOICE_OPTIONS = 2;

/** A fill-blank gap: two or more underscores */
const BLANK_MARKER = /_{2,}/;

/**
 * Answers in scripts written without spaces between words can sit inside a
 * longer run of text (e.g. 很好 in 今天天气很好), so they are matched as plain
 * substrings instead of whole words.
 */
const NO_SPACE_SCRIPT =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Make sure a fill-blank prompt really has a gap and does not give the answer
 * away. A prompt that already has a blank is kept as written; otherwise the
 * first occurrence of the answer is replaced with a blank. When the answer is
 * not in the prompt and there is no blank, the exercise is unusable (null).
 */
export function repairFillBlankPrompt(
  prompt: string,
  answer: string
): string | null {
  if (BLANK_MARKER.test(prompt)) return prompt;
  const needle = answer.trim();
  if (!needle) return null;

  const pattern = NO_SPACE_SCRIPT.test(needle)
    ? new RegExp(escapeRegExp(needle), "iu")
    : new RegExp(
        `(?<![\\p{L}\\p{N}])${escapeRegExp(needle)}(?![\\p{L}\\p{N}])`,
        "iu"
      );
  if (!pattern.test(prompt)) return null;
  return prompt.replace(pattern, "___");
}

/**
 * Join the canonical answer and any alternatives with " | " — the format
 * `isAnswerCorrect` accepts. Duplicates (ignoring case and punctuation) are
 * dropped, and an answer that already lists alternatives with " | " is kept.
 */
function mergeAcceptedAnswers(answer: string, alternatives: unknown): string {
  const candidates = answer.split("|");
  if (Array.isArray(alternatives)) {
    for (const alternative of alternatives) {
      if (typeof alternative === "string") {
        candidates.push(...alternative.split("|"));
      }
    }
  }
  const seen = new Set<string>();
  const accepted: string[] = [];
  for (const candidate of candidates) {
    const trimmed = candidate.trim();
    const key = normalizeAnswer(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    accepted.push(trimmed);
  }
  return accepted.join(" | ");
}

/** Convert a model's list of exercise objects into LessonExercise records */
export function parseExerciseItems(list: unknown): LessonExercise[] {
  if (!Array.isArray(list)) return [];
  const exercises: LessonExercise[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    let prompt = typeof record.prompt === "string" ? record.prompt.trim() : "";
    const rawAnswer =
      typeof record.answer === "string" ? record.answer.trim() : "";
    if (!prompt || !rawAnswer) continue;
    const type = ALLOWED_TYPES.includes(record.type as ExerciseType)
      ? (record.type as ExerciseType)
      : "multiple-choice";
    const options = Array.isArray(record.options)
      ? record.options
          .filter((option): option is string => typeof option === "string")
          .map((option) => option.trim())
          .filter(Boolean)
      : undefined;

    if (type === "multiple-choice") {
      // The stored answer must be one of the options, otherwise no option can
      // ever be marked correct and an empty list leaves nothing to choose.
      if (
        !options ||
        options.length < MIN_CHOICE_OPTIONS ||
        !options.some(
          (option) => normalizeAnswer(option) === normalizeAnswer(rawAnswer)
        )
      ) {
        continue;
      }
    }

    if (type === "fill-blank") {
      // Drop exercises whose prompt gives the answer away and cannot be fixed.
      const repaired = repairFillBlankPrompt(prompt, rawAnswer);
      if (!repaired) continue;
      prompt = repaired;
    }

    const answer = mergeAcceptedAnswers(rawAnswer, record.alternatives);
    if (!answer) continue;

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
        '"answer": string, "alternatives": string[] (other accepted answers; may be empty), ' +
        '"explanation": string (short explanation in ' +
        `${explanationLabel} that names the grammar rule)}. ` +
        "Exercise rules: " +
        "multiple-choice — the options are full sentences, exactly one of them follows " +
        'the rule, and "answer" is copied verbatim from "options". ' +
        'fill-blank — "prompt" is the sentence with exactly one blank written as ___ where ' +
        "the answer goes; the answer must NEVER appear in the prompt (no hints, no " +
        '"answer:" text, not even in brackets). ' +
        'translate — "prompt" like "Translate into Spanish: I speak Spanish."; "answer" is ' +
        'one natural translation and "alternatives" lists any other natural translations ' +
        "(optional subject pronoun, other valid word order, equally correct wording). " +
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

/** One free-text exercise answer waiting to be graded */
export interface ExerciseGradingItem {
  /** The exercise instruction or fill-blank sentence */
  prompt: string;
  /** Accepted answers joined with " | ", as stored on the exercise */
  expected: string;
  /** The exercise's rule explanation, used as grading context */
  explanation?: string;
  /** What the learner wrote */
  answer: string;
}

/**
 * Prompt that asks the model to grade free-text exercise answers leniently:
 * any grammatically correct answer with the right meaning is accepted, and the
 * feedback explains the mistake in the learner's own answer. The response uses
 * the same JSON contract as `parseGradingResults`.
 */
export function buildExerciseGradingMessages(
  languageCode: LanguageCode,
  items: ExerciseGradingItem[],
  explanationLabel = "English"
): ChatCompletionMessage[] {
  const language = getLanguage(languageCode);
  return [
    {
      role: "system",
      content:
        `You grade a ${language.name} learner's free-text answers to grammar exercises. ` +
        "Respond with ONLY a JSON array of objects " +
        '{"index": number, "correct": boolean, "feedback": string}. ' +
        "Accept any answer that is grammatically correct and has the same meaning as an " +
        "accepted answer, even when it is worded differently: optional subject pronouns, " +
        "other valid word order, contractions, synonyms and equally correct translations " +
        "all count as correct. " +
        "Mark an answer incorrect only for a real language error, such as the wrong tense " +
        "or mood, a wrong ending or agreement, a missing or wrong particle, or word order " +
        "that changes the meaning. Ignore harmless differences in punctuation and " +
        "capitalisation. " +
        `Write "feedback" in ${explanationLabel}: one or two sentences. ` +
        "If the answer is incorrect, quote or name the specific wrong part of the " +
        "learner's answer, explain why it is wrong, and say how to fix it (referring to " +
        'the rule when it is given). Never reply with just "incorrect". ' +
        "If the answer is correct, briefly say which rule makes it right.",
    },
    {
      role: "user",
      content: JSON.stringify(
        items.map((item, index) => ({
          index,
          exercise: item.prompt,
          acceptedAnswers: item.expected
            .split("|")
            .map((answer) => answer.trim())
            .filter(Boolean),
          rule: item.explanation ?? "",
          studentAnswer: item.answer,
        }))
      ),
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
