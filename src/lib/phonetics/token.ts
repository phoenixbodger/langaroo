import type { LanguageCode, PhoneticRun, PhoneticsResult } from "@/types";
import { segmentWords } from "../text";

const WORD_OR_GAP = /[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*|[^\p{L}\p{M}]+/gu;

/**
 * Build runs for alphabetic scripts: one run per word plus one run per
 * intervening gap (spaces, punctuation).
 */
export function buildWordRuns(
  language: LanguageCode,
  text: string,
  transliterate: (word: string) => string
): PhoneticsResult {
  const runs: PhoneticRun[] = [];
  const regex = new RegExp(WORD_OR_GAP.source, "gu");
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const chunk = match[0];
    const isWord = /[\p{L}\p{M}]/u.test(chunk);
    runs.push({
      text: chunk,
      phonetic: isWord ? transliterate(chunk) : "",
      isWord,
    });
  }
  return { language, runs, granularity: "word" };
}

/**
 * Word runs without any phonetic transcription (used as the universal
 * fallback so the reader can always render and highlight words).
 */
export function buildIdentityRuns(
  language: LanguageCode,
  text: string
): PhoneticsResult {
  const runs: PhoneticRun[] = segmentWords(text, language).map((token) => ({
    text: token.text,
    phonetic: "",
    isWord: token.isWord,
  }));
  const joined = runs.map((run) => run.text).join("");
  if (joined !== text) {
    // Segmentation should always cover the input; guard anyway
    return {
      language,
      runs: [{ text, phonetic: "", isWord: false }],
      granularity: "word",
    };
  }
  return { language, runs, granularity: "word" };
}

/** Capitalize the first letter when the source word was capitalized */
export function matchCase(source: string, output: string): string {
  const first = source[0];
  if (first && first !== first.toLowerCase()) {
    return output.charAt(0).toUpperCase() + output.slice(1);
  }
  return output;
}
