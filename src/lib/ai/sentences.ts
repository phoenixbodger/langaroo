import type { AISettings, LanguageCode } from "@/types";
import { getLanguage } from "@/lib/constants";
import { chatCompletion, extractJson, type ChatCompletionMessage } from "./client";

/** A practice sentence written by the model */
export interface GeneratedSentence {
  /** The sentence in the target language */
  text: string;
  /** Translation into the user's translation language */
  translation?: string;
}

/** A vocabulary list word offered to the model */
export interface SentenceWord {
  term: string;
  definition?: string;
}

/** How many sentences a generation asks for when the caller has no preference */
export const DEFAULT_SENTENCE_COUNT = 8;

/**
 * Extra requests allowed to pick up list words the model left out. Each pass
 * asks only for the words that are still unused, so a stubborn model cannot
 * loop forever.
 */
const MAX_REPAIR_PASSES = 2;

/** Sentences already stored, sent as "do not repeat" examples to the model */
const MAX_AVOID_SENTENCES = 20;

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
 * Lowercase and strip accents so matching ignores harmless differences. The
 * result has the same length as the input, which lets callers map matches
 * back to positions in the original text.
 */
function foldKeepingLength(text: string): string {
  let folded = "";
  for (const char of text) {
    const base = char.normalize("NFD")[0] ?? char;
    const lower = base.toLowerCase();
    // Case changes that alter the length (e.g. "İ") would break offsets
    folded += lower.length === char.length ? lower : char;
  }
  return folded;
}

/** Case-, accent-, punctuation- and whitespace-insensitive sentence identity */
export function sentenceKey(text: string): string {
  return foldKeepingLength(text)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Terms that are a phrase starting with an article or preposition ("el viaje",
 * "la llave") often appear in another form in a natural sentence ("del viaje",
 * "las llaves"). The head (last) word then still counts as a match. It must be
 * long enough to be distinctive (4+ letters, which skips short grammar words),
 * so phrases like "tener que" need the whole phrase.
 */
function headWordOf(term: string): string | null {
  if (NO_SPACE_SCRIPT.test(term)) return null;
  const words = term.split(/\s+/).filter(Boolean);
  if (words.length < 2) return null;
  const head = words[words.length - 1];
  return head.length >= 4 ? head : null;
}

/** Whole-word match in spaced scripts, substring match in the others */
function matchesNeedle(needle: string, text: string): boolean {
  if (!needle || !text) return false;
  const haystack = foldKeepingLength(text);
  if (NO_SPACE_SCRIPT.test(needle)) return haystack.includes(needle);
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeRegExp(needle)}(?![\\p{L}\\p{N}])`,
    "u"
  );
  return pattern.test(haystack);
}

/** Every needle that counts as an appearance of the term */
function needlesOf(term: string): string[] {
  const trimmed = foldKeepingLength(term.trim()).trim();
  if (!trimmed) return [];
  const head = headWordOf(trimmed);
  return head ? [trimmed, head] : [trimmed];
}

/**
 * True when the word appears in the sentence. Spaced scripts need whole-word
 * matches (so "sol" is not found in "solo"); scripts written without spaces
 * match as substrings. A phrase also counts when its head word appears, so
 * "el viaje" is used by "La llave del viaje.".
 */
export function termAppearsInText(term: string, text: string): boolean {
  return needlesOf(term).some((needle) => matchesNeedle(needle, text));
}

/** The words from `terms` that appear in the sentence */
export function termsInText(terms: string[], text: string): string[] {
  return terms.filter((term) => termAppearsInText(term, text));
}

/** The words from `terms` that appear in none of the sentences */
export function findUnusedTerms(terms: string[], texts: string[]): string[] {
  return terms.filter(
    (term) => !texts.some((text) => termAppearsInText(term, text))
  );
}

/** A piece of a sentence; `isTerm` marks a word from the vocabulary list */
export interface HighlightRun {
  text: string;
  isTerm: boolean;
}

/**
 * Split a sentence into runs so list words can be highlighted. Longer words
 * win over shorter ones that overlap them (e.g. "buenos días" before "días"),
 * and the head word of a phrase is highlighted when the whole phrase is not
 * in the sentence ("viaje" in "La llave del viaje.").
 */
export function splitHighlightRuns(
  text: string,
  terms: string[]
): HighlightRun[] {
  if (!text) return [];
  const needles = Array.from(new Set(terms.flatMap(needlesOf))).sort(
    (a, b) => b.length - a.length
  );
  if (needles.length === 0) return [{ text, isTerm: false }];

  const folded = foldKeepingLength(text);
  const spans: { start: number; end: number }[] = [];
  for (const needle of needles) {
    const pattern = NO_SPACE_SCRIPT.test(needle)
      ? new RegExp(escapeRegExp(needle), "gu")
      : new RegExp(
          `(?<![\\p{L}\\p{N}])${escapeRegExp(needle)}(?![\\p{L}\\p{N}])`,
          "gu"
        );
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(folded)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      if (start < end && !spans.some((s) => start < s.end && end > s.start)) {
        spans.push({ start, end });
      }
      if (match[0].length === 0) pattern.lastIndex++;
    }
  }
  if (spans.length === 0) return [{ text, isTerm: false }];

  spans.sort((a, b) => a.start - b.start);
  const runs: HighlightRun[] = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start > cursor) {
      runs.push({ text: text.slice(cursor, span.start), isTerm: false });
    }
    runs.push({ text: text.slice(span.start, span.end), isTerm: true });
    cursor = span.end;
  }
  if (cursor < text.length) {
    runs.push({ text: text.slice(cursor), isTerm: false });
  }
  return runs;
}

/**
 * Prompt that asks the model for practice sentences using the words of a
 * vocabulary list. A sentence may use several words, but every word must be
 * used at least once across the set.
 */
export function buildSentenceMessages(
  languageCode: LanguageCode,
  words: SentenceWord[],
  count = DEFAULT_SENTENCE_COUNT,
  translationLabel = "English",
  avoid: string[] = []
): ChatCompletionMessage[] {
  const language = getLanguage(languageCode);
  const wordLines = words
    .map((word) => {
      const definition = word.definition?.trim();
      return `- ${word.term.trim()}${definition ? ` — ${definition}` : ""}`;
    })
    .join("\n");
  const avoidBlock = avoid.slice(0, MAX_AVOID_SENTENCES);
  return [
    {
      role: "system",
      content:
        `You write short practice sentences in ${language.name} for language learners. ` +
        "Respond with ONLY a JSON array, no prose, no markdown fences. " +
        'Each item: {"text": string, "translation": string, "uses": string[]}. ' +
        `"text" is one natural ${language.name} sentence. ` +
        `"translation" is the same sentence written in ${translationLabel}. ` +
        '"uses" lists the words from the word list that appear in the sentence. ' +
        "Sentence rules: " +
        "write natural, everyday sentences of about 4-12 words at an intermediate learner level; " +
        "one sentence may use several words from the list; " +
        "use EVERY word from the list at least once across all the sentences you write; " +
        "use each word exactly as it is written in the list (same form and spelling) — " +
        "never translate it or change it to another form; " +
        "never write a sentence that repeats one from the DO NOT REPEAT list; " +
        'only list words in "uses" that really appear in "text".',
    },
    {
      role: "user",
      content:
        `Language: ${language.name}. Write ${count} sentences for this vocabulary list.\n` +
        `WORD LIST (${words.length}):\n${wordLines}` +
        (avoidBlock.length > 0
          ? `\n\nDO NOT REPEAT these sentences:\n${avoidBlock
              .map((sentence) => `- ${sentence}`)
              .join("\n")}`
          : ""),
    },
  ];
}


/** Convert the model's JSON into sentences, dropping duplicates and blanks */
export function parseGeneratedSentences(raw: string): GeneratedSentence[] {
  const parsed = extractJson<unknown>(raw);
  const list = Array.isArray(parsed)
    ? parsed
    : parsed &&
        typeof parsed === "object" &&
        Array.isArray((parsed as { sentences?: unknown }).sentences)
      ? (parsed as { sentences: unknown[] }).sentences
      : null;
  if (!list) return [];

  const sentences: GeneratedSentence[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const text = typeof record.text === "string" ? record.text.trim() : "";
    if (!text) continue;
    const key = sentenceKey(text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const translation =
      typeof record.translation === "string" ? record.translation.trim() : "";
    sentences.push({ text, translation: translation || undefined });
  }
  return sentences;
}

/** Calls the model with the sentence prompt; injected in tests */
export type SentenceCompleter = (
  messages: ChatCompletionMessage[],
  signal?: AbortSignal
) => Promise<string>;

export interface SentenceGenerationOptions {
  settings: AISettings;
  language: LanguageCode;
  /** The words of the list; every one of them must end up in a sentence */
  words: SentenceWord[];
  /** Existing sentence texts; new sentences must not repeat them */
  existingTexts?: string[];
  count?: number;
  translationLabel?: string;
  signal?: AbortSignal;
  /** Override the AI call (tests) */
  complete?: SentenceCompleter;
}

export interface SentenceGenerationResult {
  /** New sentences for the list, in the order the model produced them */
  sentences: GeneratedSentence[];
  /** List words that do not appear in any sentence (existing or new) */
  missing: string[];
}

/**
 * Ask the model for practice sentences that use every word of a list. The
 * first request asks for the whole list; if the model skipped words, up to
 * two follow-up requests ask for just the missing ones. Sentences that repeat
 * an existing sentence are dropped, and a failing follow-up keeps the
 * sentences that were already produced.
 */
export async function generateVocabularySentences({
  settings,
  language,
  words,
  existingTexts = [],
  count = DEFAULT_SENTENCE_COUNT,
  translationLabel = "English",
  signal,
  complete,
}: SentenceGenerationOptions): Promise<SentenceGenerationResult> {
  const terms = Array.from(
    new Set(words.map((word) => word.term.trim()).filter(Boolean))
  );
  if (terms.length === 0) return { sentences: [], missing: [] };

  const call: SentenceCompleter =
    complete ??
    ((messages, requestSignal) =>
      chatCompletion({ settings, messages, signal: requestSignal }));

  const known = new Set(existingTexts.map(sentenceKey));
  const collected: GeneratedSentence[] = [];

  function accept(raw: string): void {
    for (const sentence of parseGeneratedSentences(raw)) {
      const key = sentenceKey(sentence.text);
      if (!key || known.has(key)) continue;
      known.add(key);
      collected.push(sentence);
    }
  }

  const allTexts = () => [
    ...existingTexts,
    ...collected.map((sentence) => sentence.text),
  ];

  // First request: cover the whole list
  accept(
    await call(
      buildSentenceMessages(
        language,
        words,
        count,
        translationLabel,
        existingTexts
      ),
      signal
    )
  );

  // Follow-up requests: only the words the model left out
  for (let pass = 0; pass < MAX_REPAIR_PASSES; pass++) {
    const missing = findUnusedTerms(terms, allTexts());
    if (missing.length === 0) break;
    const missingSet = new Set(missing);
    const repairWords = words.filter((word) =>
      missingSet.has(word.term.trim())
    );
    try {
      accept(
        await call(
          buildSentenceMessages(
            language,
            repairWords,
            Math.max(2, Math.ceil(missing.length / 2)),
            translationLabel,
            allTexts()
          ),
          signal
        )
      );
    } catch (error) {
      if ((error as Error).name === "AbortError") throw error;
      // Keep what we have; the words stay reported as missing
      break;
    }
  }

  if (collected.length === 0) {
    throw new Error(
      "The model did not return new usable sentences. Please try again."
    );
  }

  return {
    sentences: collected,
    missing: findUnusedTerms(terms, allTexts()),
  };
}

