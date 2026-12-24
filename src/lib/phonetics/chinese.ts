import { pinyin } from "pinyin-pro";
import { segmentWithIntl } from "@/lib/text";
import type { PhoneticRun, PhoneticsProvider } from "@/types";

/** Pinyin for a word, joining the readings of its Han characters with spaces */
function pinyinForWord(text: string): string {
  const items = pinyin(text, { type: "all" });
  return items
    .filter((item) => item.isZh)
    .map((item) => item.pinyin)
    .join(" ");
}

/**
 * Word-level runs via Intl.Segmenter (ICU dictionary segmentation), so
 * Chinese is split into words/phrases (语言, 钥匙, ...) rather than single
 * characters. Returns null when Intl.Segmenter is unavailable.
 */
function buildWordRuns(text: string): PhoneticRun[] | null {
  const tokens = segmentWithIntl(text, "zh");
  if (!tokens) return null;
  return tokens.map((token) => ({
    text: token.text,
    phonetic: token.isWord ? pinyinForWord(token.text) : "",
    isWord: token.isWord,
  }));
}

/** Fallback without Intl.Segmenter: one pinyin reading per Han character */
function buildCharacterRuns(text: string): PhoneticRun[] {
  const items = pinyin(text, { type: "all" });
  return items.map((item) => {
    const isHan = Boolean(item.isZh);
    return {
      text: item.origin,
      phonetic: isHan ? item.pinyin || "" : "",
      isWord: isHan,
    };
  });
}

/**
 * Chinese → Hanyu Pinyin with tone marks. Words are segmented with
 * Intl.Segmenter so pinyin, highlighting and click-to-save operate on word
 * phrases; non-Han tokens (Latin letters, numbers, punctuation, spaces) pass
 * through without a phonetic transcription.
 */
export const chineseProvider: PhoneticsProvider = {
  language: "zh",
  label: "Pinyin",
  granularity: "word",
  async convert(text) {
    const wordRuns = buildWordRuns(text);
    if (wordRuns) {
      return { language: "zh", runs: wordRuns, granularity: "word" };
    }
    return {
      language: "zh",
      runs: buildCharacterRuns(text),
      granularity: "character",
    };
  },
};
