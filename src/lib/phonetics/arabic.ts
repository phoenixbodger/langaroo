import type { PhoneticsProvider } from "@/types";
import { buildWordRuns } from "./token";

/** Standard academic transliteration (simplified Buckwalter) */
const ARABIC_MAP: Record<string, string> = {
  ا: "a",
  أ: "a",
  إ: "i",
  آ: "ā",
  ء: "ʾ",
  ؤ: "ʾ",
  ئ: "ʾ",
  ب: "b",
  ت: "t",
  ث: "th",
  ج: "j",
  ح: "ḥ",
  خ: "kh",
  د: "d",
  ذ: "dh",
  ر: "r",
  ز: "z",
  س: "s",
  ش: "sh",
  ص: "ṣ",
  ض: "ḍ",
  ط: "ṭ",
  ظ: "ẓ",
  ع: "ʿ",
  غ: "gh",
  ف: "f",
  ق: "q",
  ك: "k",
  ل: "l",
  م: "m",
  ن: "n",
  ه: "h",
  و: "w",
  ي: "y",
  ى: "ā",
  ة: "a",
  // Harakat (short vowels) — present in fully vocalized text
  "\u064e": "a",
  "\u064f": "u",
  "\u0650": "i",
  "\u064b": "an",
  "\u064c": "un",
  "\u064d": "in",
  "\u0651": "", // shadda
  "\u0652": "", // sukun
  "\u0640": "", // tatweel
};

function transliterateArabic(word: string): string {
  let output = "";
  for (const char of word) {
    const mapped = ARABIC_MAP[char];
    output += mapped !== undefined ? mapped : char;
  }
  return output;
}

export const arabicProvider: PhoneticsProvider = {
  language: "ar",
  label: "Transliteration",
  granularity: "word",
  async convert(text) {
    return buildWordRuns("ar", text, transliterateArabic);
  },
};
