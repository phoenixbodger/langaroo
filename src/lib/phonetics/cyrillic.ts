import type { PhoneticsProvider } from "@/types";
import { buildWordRuns, matchCase } from "./token";

const RUSSIAN_MAP: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

const UKRAINIAN_MAP: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "h",
  ґ: "g",
  д: "d",
  е: "e",
  є: "ye",
  ж: "zh",
  з: "z",
  и: "y",
  і: "i",
  ї: "yi",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ь: "",
  ю: "yu",
  я: "ya",
  "'": "",
  "’": "",
};

function transliterate(word: string, map: Record<string, string>): string {
  let output = "";
  for (const char of word.toLowerCase()) {
    output += map[char] ?? char;
  }
  return matchCase(word, output);
}

export const russianProvider: PhoneticsProvider = {
  language: "ru",
  label: "Transliteration",
  granularity: "word",
  async convert(text) {
    return buildWordRuns("ru", text, (word) =>
      transliterate(word, RUSSIAN_MAP)
    );
  },
};

export const ukrainianProvider: PhoneticsProvider = {
  language: "uk",
  label: "Transliteration",
  granularity: "word",
  async convert(text) {
    return buildWordRuns("uk", text, (word) =>
      transliterate(word, UKRAINIAN_MAP)
    );
  },
};
