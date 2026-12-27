export interface TextToken {
  text: string;
  /** Start offset (inclusive) in the source string */
  start: number;
  /** End offset (exclusive) */
  end: number;
  isWord: boolean;
}

/** Strip markdown syntax, producing readable plain text for the reader */
export function markdownToPlainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/(\*\*\*|___)(.*?)\1/g, "$2")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/^\s*(---|\*\*\*|___)\s*$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const SENTENCE_TERMINATORS = new Set([
  ".",
  "!",
  "?",
  "。",
  "！",
  "？",
  "؛",
  "؟",
  "…",
]);

const CJK_TERMINATORS = new Set(["。", "！", "？"]);

/**
 * Chunks without any letter or number (punctuation-only lines such as "……" or
 * divider symbols) are not sentences: speech synthesis returns no audio for
 * them, so they are skipped entirely.
 */
const SPEAKABLE_CONTENT = /[\p{L}\p{N}]/u;

/**
 * Split text into sentence-like chunks for speech synthesis and display.
 * Line breaks always start a new chunk, which keeps TTS utterances short.
 * Chunks with nothing speakable are dropped.
 */
export function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let current = "";
    for (let i = 0; i < trimmed.length; i++) {
      const char = trimmed[i];
      current += char;
      const next = trimmed[i + 1];
      const atBoundary =
        SENTENCE_TERMINATORS.has(char) &&
        (CJK_TERMINATORS.has(char) ||
          next === undefined ||
          /\s/.test(next) ||
          next === "«" ||
          next === '"' ||
          next === "”");
      if (atBoundary) {
        const chunk = current.trim();
        if (chunk && SPEAKABLE_CONTENT.test(chunk)) sentences.push(chunk);
        current = "";
      }
    }
    const rest = current.trim();
    if (rest && SPEAKABLE_CONTENT.test(rest)) sentences.push(rest);
  }

  return sentences;
}

/**
 * Word segmentation backed by Intl.Segmenter (ICU dictionary-based, needed for
 * Chinese/Japanese/Thai). Returns null when the runtime has no word segmenter
 * or segmentation fails, so callers can choose a character-level fallback
 * instead of the regex one below.
 */
export function segmentWithIntl(
  text: string,
  locale = "en"
): TextToken[] | null {
  if (
    typeof Intl === "undefined" ||
    typeof Intl.Segmenter === "undefined"
  ) {
    return null;
  }
  try {
    const segmenter = new Intl.Segmenter(locale, { granularity: "word" });
    const tokens: TextToken[] = [];
    for (const segment of segmenter.segment(text)) {
      tokens.push({
        text: segment.segment,
        start: segment.index,
        end: segment.index + segment.segment.length,
        isWord: Boolean(segment.isWordLike),
      });
    }
    return tokens.length > 0 ? tokens : null;
  } catch {
    return null;
  }
}

/**
 * Segment text into word / non-word tokens using Intl.Segmenter when
 * available (handles CJK word segmentation and Unicode scripts), with a
 * regex fallback.
 */
export function segmentWords(text: string, locale = "en"): TextToken[] {
  const intlTokens = segmentWithIntl(text, locale);
  if (intlTokens) return intlTokens;

  const tokens: TextToken[] = [];
  const pattern = /[\p{L}\p{M}\p{N}]+(?:['’\-][\p{L}\p{M}\p{N}]+)*|\s+|[^\s]/gu;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    tokens.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
      isWord: /[\p{L}\p{M}\p{N}]/u.test(match[0]),
    });
  }
  return tokens;
}
