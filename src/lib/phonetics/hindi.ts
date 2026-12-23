import type { PhoneticsProvider } from "@/types";
import { buildWordRuns } from "./token";

/** Devanagari → IAST transliteration */

// Consonants WITHOUT the inherent "a"; the vowel is added by the loop
const CONSONANTS: Record<string, string> = {
  क: "k",
  ख: "kh",
  ग: "g",
  घ: "gh",
  ङ: "ṅ",
  च: "c",
  छ: "ch",
  ज: "j",
  झ: "jh",
  ञ: "ñ",
  ट: "ṭ",
  ठ: "ṭh",
  ड: "ḍ",
  ढ: "ḍh",
  ण: "ṇ",
  त: "t",
  थ: "th",
  द: "d",
  ध: "dh",
  न: "n",
  प: "p",
  फ: "ph",
  ब: "b",
  भ: "bh",
  म: "m",
  य: "y",
  र: "r",
  ल: "l",
  व: "v",
  श: "ś",
  ष: "ṣ",
  स: "s",
  ह: "h",
  // Precomposed nukta consonants
  क़: "q",
  ख़: "x",
  ग़: "ġ",
  ज़: "z",
  ड़: "ṛ",
  ढ़: "ṛh",
  फ़: "f",
};

const INDEPENDENT_VOWELS: Record<string, string> = {
  अ: "a",
  आ: "ā",
  इ: "i",
  ई: "ī",
  उ: "u",
  ऊ: "ū",
  ऋ: "ṛ",
  ए: "e",
  ऐ: "ai",
  ओ: "o",
  औ: "au",
};

const MATRAS: Record<string, string> = {
  "\u093e": "ā", // ा
  "\u093f": "i", // ि
  "\u0940": "ī", // ी
  "\u0941": "u", // ु
  "\u0942": "ū", // ू
  "\u0943": "ṛ", // ृ
  "\u0947": "e", // े
  "\u0948": "ai", // ै
  "\u094b": "o", // ो
  "\u094c": "au", // ौ
};

const VIRAMA = "\u094d"; // ्
const NUKTA = "\u093c"; // ़ (combining)
const ANUSVARA = "\u0902"; // ं
const VISARGA = "\u0903"; // ः

/** Consonant + combining nukta → IAST base */
const NUKTA_BASES: Record<string, string> = {
  क: "q",
  ख: "x",
  ग: "ġ",
  ज: "z",
  ड: "ṛ",
  ढ: "ṛh",
  फ: "f",
};

function transliterateHindi(word: string): string {
  let output = "";
  let i = 0;
  while (i < word.length) {
    const char = word[i];

    if (CONSONANTS[char] !== undefined) {
      let base = CONSONANTS[char];
      i += 1;
      // Combining nukta following the consonant (e.g. पढ़ना)
      if (word[i] === NUKTA) {
        base = NUKTA_BASES[char] ?? base;
        i += 1;
      }
      output += base;
      const next = word[i];
      if (next === VIRAMA) {
        // Virama suppresses the inherent vowel
        i += 1;
        continue;
      }
      if (next !== undefined && MATRAS[next] !== undefined) {
        output += MATRAS[next];
        i += 1;
        continue;
      }
      output += "a";
      continue;
    }

    if (INDEPENDENT_VOWELS[char] !== undefined) {
      output += INDEPENDENT_VOWELS[char];
      i += 1;
      continue;
    }

    if (char === ANUSVARA) {
      output += "ṃ";
      i += 1;
      continue;
    }
    if (char === VISARGA) {
      output += "ḥ";
      i += 1;
      continue;
    }

    output += char;
    i += 1;
  }
  return output;
}

export const hindiProvider: PhoneticsProvider = {
  language: "hi",
  label: "IAST",
  granularity: "word",
  async convert(text) {
    return buildWordRuns("hi", text, transliterateHindi);
  },
};
