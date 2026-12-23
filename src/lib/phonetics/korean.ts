import * as Hangul from "hangul-js";
import type { PhoneticRun, PhoneticsProvider } from "@/types";

/**
 * Revised Romanization approximations (no phonological assimilation).
 * Syllables are decomposed arithmetically from their Unicode code point:
 *   code = 0xAC00 + (cho * 21 + jung) * 28 + jong
 */
const CHO_ROMAN = [
  "g", "kk", "n", "d", "tt", "r", "m", "b", "pp",
  "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h",
];

const JUNG_ROMAN = [
  "a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o",
  "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu",
  "eu", "ui", "i",
];

const JONG_ROMAN = [
  "", "k", "k", "ks", "n", "nj", "nh", "t", "l", "lk", "lm", "lb",
  "ls", "lt", "lp", "lh", "m", "p", "ps", "t", "t", "ng", "t", "t",
  "k", "t", "p", "h",
];

const HANGUL_BASE = 0xac00;
const HANGUL_LAST = 0xd7a3;

function isHangulSyllable(char: string): boolean {
  const code = char.charCodeAt(0);
  return (
    Hangul.isHangul(char) && code >= HANGUL_BASE && code <= HANGUL_LAST
  );
}

function romanizeSyllable(char: string): string {
  const index = char.charCodeAt(0) - HANGUL_BASE;
  const cho = Math.floor(index / (21 * 28));
  const jung = Math.floor((index % (21 * 28)) / 28);
  const jong = index % 28;
  return (
    (CHO_ROMAN[cho] ?? "") +
    (JUNG_ROMAN[jung] ?? "") +
    (JONG_ROMAN[jong] ?? "")
  );
}

export const koreanProvider: PhoneticsProvider = {
  language: "ko",
  label: "Romanization",
  granularity: "character",
  async convert(text) {
    const runs: PhoneticRun[] = [];
    let gap = "";

    for (const char of text) {
      if (isHangulSyllable(char)) {
        if (gap) {
          runs.push({ text: gap, phonetic: "", isWord: false });
          gap = "";
        }
        runs.push({
          text: char,
          phonetic: romanizeSyllable(char),
          isWord: true,
        });
      } else {
        gap += char;
      }
    }
    if (gap) runs.push({ text: gap, phonetic: "", isWord: false });

    return { language: "ko", runs, granularity: "character" };
  },
};
