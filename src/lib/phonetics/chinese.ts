import { pinyin } from "pinyin-pro";
import type { PhoneticRun, PhoneticsProvider } from "@/types";

/**
 * Chinese → Hanyu Pinyin with tone marks, one reading per Han character.
 * Non-Han characters (Latin letters, punctuation, spaces) pass through.
 */
export const chineseProvider: PhoneticsProvider = {
  language: "zh",
  label: "Pinyin",
  granularity: "character",
  async convert(text) {
    const items = pinyin(text, { type: "all" });
    const runs: PhoneticRun[] = items.map((item) => {
      const isHan = Boolean(item.isZh);
      return {
        text: item.origin,
        phonetic: isHan ? item.pinyin || "" : "",
        isWord: isHan,
      };
    });
    return { language: "zh", runs, granularity: "character" };
  },
};
