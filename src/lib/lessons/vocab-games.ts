import {
  chatCompletion,
  isAIConfigured,
  type ChatCompletionMessage,
} from "@/lib/ai/client";
import {
  buildGradingMessages,
  normalizeAnswer,
  parseGradingResults,
} from "@/lib/ai/prompts";
import { getLanguage } from "@/lib/constants";
import { isAnswerCorrect, type TextConverter } from "@/lib/lessons/answers";
import type {
  AISettings,
  LanguageCode,
  VocabularySentence,
  VocabularyWord,
} from "@/types";

/** Random source used for shuffling and mixing (injected in tests) */
export type Rng = () => number;

const identity: TextConverter = (text) => text;

/** Round sizes offered by both vocabulary games */
export const GAME_COUNTS: { value: string; label: string }[] = [
  { value: "5", label: "5" },
  { value: "10", label: "10" },
  { value: "20", label: "20" },
  { value: "all", label: "All" },
];

/** Questions per round when the learner has no preference */
export const DEFAULT_GAME_COUNT = 10;

/** A round size: a number of questions or "all" of them */
export type GameCount = number | "all";

/** Parse a `GAME_COUNTS` select value into a round size */
export function parseGameCount(value: string): GameCount {
  return value === "all" ? "all" : Number(value);
}

/* ------------------------------- Shuffling ------------------------------ */

/** Fisher–Yates shuffle; returns a new array and never mutates the input */
export function shuffle<T>(items: T[], rng: Rng = Math.random): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Shuffle the pool and take the requested number of items (or all) */
export function pickRound<T>(
  items: T[],
  count: GameCount,
  rng: Rng = Math.random
): T[] {
  const pool = shuffle(items, rng);
  return count === "all" || count >= pool.length ? pool : pool.slice(0, count);
}

/* ------------------------------ Listen/Write ----------------------------- */

/** Which side of a word is played aloud and which one is typed */
export type ListenWriteDirection =
  | "word-to-definition"
  | "definition-to-word"
  | "mixed";

export type ListenWriteResolvedDirection =
  | "word-to-definition"
  | "definition-to-word";

/** What the learner types: a definition or the word itself */
export type ListenWriteKind = "definition" | "term";

export interface ListenWriteQuestion {
  word: VocabularyWord;
  direction: ListenWriteResolvedDirection;
  kind: ListenWriteKind;
  /** Line shown above the answer box */
  instruction: string;
  /** Text read aloud to the learner */
  audioText: string;
  /** BCP-47 tag used to read `audioText` aloud */
  audioLang: string;
  /** Expected answer exactly as stored (converted for display and checking) */
  expected: string;
}

/** BCP-47 tag used for definitions when no translation target is known */
export const DEFAULT_DEFINITION_TTS_LANG = "en-US";

export interface ListenWriteOptions {
  /** Display conversion for Chinese (Simplified ↔ Traditional) */
  convert?: TextConverter;
  /** BCP-47 tag used to read the definition aloud (the translation target) */
  definitionLang?: string;
  rng?: Rng;
}

/** Resolve "mixed" into one of the two concrete directions */
export function resolveListenWriteDirection(
  direction: ListenWriteDirection,
  rng: Rng = Math.random
): ListenWriteResolvedDirection {
  if (direction !== "mixed") return direction;
  return rng() < 0.5 ? "word-to-definition" : "definition-to-word";
}

/**
 * Build one Listen/Write question: either the word is played aloud and the
 * learner writes its definition, or the definition is played aloud and the
 * learner writes the word.
 */
export function buildListenWriteQuestion(
  word: VocabularyWord,
  direction: ListenWriteDirection,
  {
    convert = identity,
    definitionLang = DEFAULT_DEFINITION_TTS_LANG,
    rng = Math.random,
  }: ListenWriteOptions = {}
): ListenWriteQuestion {
  const resolved = resolveListenWriteDirection(direction, rng);
  const definition = word.definition.trim();
  if (resolved === "word-to-definition") {
    return {
      word,
      direction: resolved,
      kind: "definition",
      instruction: "Listen, then write the definition",
      audioText: convert(word.term),
      audioLang: getLanguage(word.language).ttsLang,
      expected: definition,
    };
  }
  return {
    word,
    direction: resolved,
    kind: "term",
    instruction: "Listen, then write the word",
    audioText: definition,
    audioLang: definitionLang,
    expected: word.term,
  };
}

/* --------------------------- Multiple-choice hint ------------------------ */

export interface MultipleChoice {
  /** Option texts, already shuffled, with the correct one included */
  options: string[];
  /** Index of the correct option in `options` */
  correctIndex: number;
}

/**
 * Build the multiple-choice hint shown when the learner is stuck: the correct
 * answer plus up to `count - 1` distractors drawn from the other words of the
 * list. Returns null when no distractor is available, so the hint can be
 * hidden instead of showing a single option.
 */
export function buildMultipleChoice(
  correct: string,
  pool: string[],
  count = 4,
  rng: Rng = Math.random
): MultipleChoice | null {
  const answer = correct.trim();
  const answerKey = normalizeAnswer(answer);
  if (!answerKey) return null;

  const seen = new Set<string>([answerKey]);
  const distractors: string[] = [];
  for (const candidate of shuffle(pool, rng)) {
    const text = candidate.trim();
    const key = normalizeAnswer(text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    distractors.push(text);
    if (distractors.length >= Math.max(1, count - 1)) break;
  }
  if (distractors.length === 0) return null;

  const options = shuffle([answer, ...distractors], rng);
  return { options, correctIndex: options.indexOf(answer) };
}

/* ------------------------------ Answer checking -------------------------- */

/** What kind of answer the learner typed */
export type VocabAnswerKind = "definition" | "term" | "translation";

/** Words too generic to judge a definition by on their own */
const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "to",
  "of",
  "in",
  "on",
  "at",
  "by",
  "for",
  "and",
  "or",
  "is",
  "are",
  "be",
  "it",
  "that",
  "this",
  "with",
  "as",
  "from",
]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** True when `needle` appears in `haystack` as whole words (both normalized) */
function containsWholeWords(haystack: string, needle: string): boolean {
  if (!needle) return false;
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeRegExp(needle)}(?![\\p{L}\\p{N}])`,
    "u"
  );
  return pattern.test(haystack);
}

/** Meaningful words of a normalized text (stopwords removed) */
function significantWords(text: string): string[] {
  return text.split(" ").filter((word) => word && !STOPWORDS.has(word));
}

/** True when both texts have the same meaningful words ("a key" / "the key") */
function sameSignificantWords(a: string, b: string): boolean {
  const wordsA = significantWords(a).slice().sort();
  const wordsB = significantWords(b).slice().sort();
  if (wordsA.length === 0 || wordsA.length !== wordsB.length) return false;
  return wordsA.every((word, index) => word === wordsB[index]);
}

/** Split a stored definition into accepted senses ("to run; to go fast") */
export function definitionSenses(definition: string): string[] {
  return definition
    .split(/[;|/]/)
    .map((sense) => sense.trim())
    .filter(Boolean);
}

/**
 * Local check for a typed definition. Definitions are free text, so besides an
 * exact (normalized) match of any sense, a typed answer counts when it is a
 * meaningful part of the sense ("key" for "a key") or contains the sense as
 * whole words ("a key that opens locks" for "key"). Anything beyond that is
 * left to the lenient AI grader.
 */
export function definitionMatches(
  given: string,
  definition: string,
  convert: TextConverter = identity
): boolean {
  const answer = normalizeAnswer(convert(given));
  if (!answer) return false;
  return definitionSenses(definition).some((sense) => {
    const target = normalizeAnswer(convert(sense));
    if (!target) return false;
    if (target === answer) return true;
    // "a key" and "the key" are the same answer
    if (sameSignificantWords(answer, target)) return true;
    if (answer.length >= 2 && !STOPWORDS.has(answer)) {
      if (containsWholeWords(target, answer)) return true;
    }
    if (target.length >= 2 && !STOPWORDS.has(target)) {
      if (containsWholeWords(answer, target)) return true;
    }
    return false;
  });
}

/**
 * Local check for any vocabulary game answer. Words and translations use the
 * lesson answer matcher (normalized, `|` alternatives, either Chinese script);
 * definitions use the looser definition matcher.
 */
export function matchesVocabAnswer(
  given: string,
  expected: string,
  kind: VocabAnswerKind,
  convert: TextConverter = identity
): boolean {
  if (kind === "definition") return definitionMatches(given, expected, convert);
  return isAnswerCorrect(given, expected, convert);
}

/* --------------------------------- Grading ------------------------------- */

/** Calls the model with the grading prompt; injected in tests */
export type VocabGradeCompleter = (
  messages: ChatCompletionMessage[],
  signal?: AbortSignal
) => Promise<string>;

export interface VocabGradeOptions {
  settings: AISettings;
  /** Language of the vocabulary list (context for the grader) */
  language: LanguageCode;
  /** The question the learner answered, for grading context */
  question: string;
  /** The accepted answer, exactly as stored */
  expected: string;
  /** What the learner typed */
  answer: string;
  kind: VocabAnswerKind;
  /** Display conversion for Chinese (applied to both sides) */
  convert?: TextConverter;
  /** Override the AI call (tests) */
  complete?: VocabGradeCompleter;
}

export interface VocabGradeResult {
  correct: boolean;
  /** Short feedback from the AI grader, when one ran */
  feedback?: string;
  /** True when the verdict came from the AI grader */
  usedAI: boolean;
}

/**
 * Grade one vocabulary game answer. A local match passes immediately without
 * using the AI; otherwise, when an AI provider is configured, the model grades
 * leniently (synonyms and other valid wordings count) and explains its verdict
 * in one short sentence. Without AI, or when the call fails, the local verdict
 * stands.
 */
export async function gradeVocabAnswer({
  settings,
  language,
  question,
  expected,
  answer,
  kind,
  convert = identity,
  complete,
}: VocabGradeOptions): Promise<VocabGradeResult> {
  if (matchesVocabAnswer(answer, expected, kind, convert)) {
    return { correct: true, usedAI: false };
  }
  if (!complete && !isAIConfigured(settings)) {
    return { correct: false, usedAI: false };
  }
  try {
    const call: VocabGradeCompleter =
      complete ??
      ((messages, signal) => chatCompletion({ settings, messages, signal }));
    const raw = await call(
      buildGradingMessages(language, [
        {
          question: convert(question),
          expected: convert(expected),
          answer: convert(answer),
        },
      ])
    );
    const result = parseGradingResults(raw).find((item) => item.index === 0);
    if (!result) return { correct: false, usedAI: false };
    return {
      correct: result.correct,
      feedback: result.feedback || undefined,
      usedAI: true,
    };
  } catch (error) {
    console.error("AI grading failed, using local grading", error);
    return { correct: false, usedAI: false };
  }
}

/* -------------------------------- Translate ------------------------------ */

/** Which way a Translate question goes */
export type TranslateDirection =
  | "target-to-translation"
  | "translation-to-target"
  | "mixed";

export type TranslateResolvedDirection =
  | "target-to-translation"
  | "translation-to-target";

export interface TranslateQuestion {
  sentence: VocabularySentence;
  direction: TranslateResolvedDirection;
  /** The text shown to the learner (converted for Chinese) */
  prompt: string;
  /** Line shown under the prompt */
  instruction: string;
  /** Expected answer exactly as stored */
  expected: string;
  /** True when listening to the prompt in the list's language makes sense */
  canListen: boolean;
}

export interface TranslateOptions {
  /** Display conversion for Chinese (Simplified ↔ Traditional) */
  convert?: TextConverter;
  /** English name of the list's language (e.g. "Spanish") */
  languageName?: string;
  /** English label of the translation target (e.g. "English") */
  translationLabel?: string;
  rng?: Rng;
}

/** Resolve "mixed" into one of the two concrete directions */
export function resolveTranslateDirection(
  direction: TranslateDirection,
  rng: Rng = Math.random
): TranslateResolvedDirection {
  if (direction !== "mixed") return direction;
  return rng() < 0.5 ? "target-to-translation" : "translation-to-target";
}

/**
 * Build one Translate question: either the target-language sentence is shown
 * and the stored translation is typed, or the translation is shown and the
 * learner writes the sentence in the target language.
 */
export function buildTranslateQuestion(
  sentence: VocabularySentence,
  direction: TranslateDirection,
  {
    convert = identity,
    languageName,
    translationLabel = "English",
    rng = Math.random,
  }: TranslateOptions = {}
): TranslateQuestion {
  const resolved = resolveTranslateDirection(direction, rng);
  const targetName = languageName ?? getLanguage(sentence.language).name;
  if (resolved === "target-to-translation") {
    return {
      sentence,
      direction: resolved,
      prompt: convert(sentence.text),
      instruction: `Translate this sentence into ${translationLabel}`,
      expected: sentence.translation?.trim() ?? "",
      canListen: true,
    };
  }
  return {
    sentence,
    direction: resolved,
    prompt: sentence.translation?.trim() ?? "",
    instruction: `Write this sentence in ${targetName}`,
    expected: sentence.text,
    canListen: false,
  };
}
