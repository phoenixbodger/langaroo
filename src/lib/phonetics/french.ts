import type { PhoneticsProvider } from "@/types";
import { buildWordRuns } from "./token";

/**
 * Ordered rewrite rules for French → IPA approximations.
 * Digraphs/nasals first, then letters and context rules.
 */
const FRENCH_RULES: [RegExp, string][] = [
  [/eaux?$/g, "o"],
  [/eau/g, "o"],
  [/au/g, "o"],
  [/œu|eu/g, "ø"],
  [/oui/g, "wi"],
  [/oi/g, "wa"],
  [/ou/g, "u"],
  [/ai|ei/g, "ɛ"],
  [/ain|ein/g, "ɛ̃"],
  [/[ae]in|im/g, "ɛ̃"],
  [/(an|am|en|em)(?=[bcdfghjklmnpqrstvwxz]|$)/g, "ɑ̃"],
  [/(on|om)(?=[bcdfghjklmnpqrstvwxz]|$)/g, "ɔ̃"],
  [/oin(?=[bcdfghjklmnpqrstvwxz]|$)/g, "wɛ̃"],
  [/ph/g, "f"],
  [/ch/g, "ʃ"],
  [/th/g, "t"],
  [/gn/g, "ɲ"],
  [/qu/g, "k"],
  [/gu(?=[ei])/g, "g"],
  [/(?<=[aeiouy])s(?=[aeiouy])/g, "z"],
  [/ill/g, "ij"],
  [/é/g, "e"],
  [/è|ê/g, "ɛ"],
  [/à|â/g, "a"],
  [/ù|û/g, "y"],
  [/î|ï/g, "i"],
  [/ô/g, "o"],
  [/ë/g, "ɛ"],
  [/ç/g, "s"],
  [/c(?=[ei])/g, "s"],
  [/c/g, "k"],
  [/g(?=[ei])/g, "ʒ"],
  [/j/g, "ʒ"],
  [/y/g, "i"],
];

/** Very common short words whose spelling does not follow the rules */
const FRENCH_EXCEPTIONS: Record<string, string> = {
  le: "lə",
  de: "də",
  que: "kə",
  me: "mə",
  te: "tə",
  se: "sə",
  ce: "sə",
  ne: "nə",
  je: "ʒə",
  et: "e",
  est: "ɛ",
  es: "ɛ",
  les: "le",
  des: "de",
  mes: "me",
  tes: "te",
  ses: "se",
  ces: "se",
  une: "yn",
  un: "œ̃",
  dans: "dɑ̃",
  sont: "sɔ̃",
  avec: "avɛk",
  pour: "puʁ",
  mais: "mɛ",
};

function ipaFrench(word: string): string {
  const lower = word.toLowerCase();
  const exception = FRENCH_EXCEPTIONS[lower];
  if (exception) return exception;

  // Drop silent endings on the raw spelling first, so that accents (é, è)
  // are not mistaken for the silent final "e".
  let result = lower
    .replace(/ent$/g, "")
    .replace(/e$/g, "")
    .replace(/[dtsxzp]$/g, "");

  for (const [pattern, replacement] of FRENCH_RULES) {
    result = result.replace(pattern, replacement);
  }

  // Trailing silent consonants exposed after the rewrites (e.g. "prends")
  result = result.replace(/[tsxpz]$/g, "");
  return result || lower;
}

export const frenchProvider: PhoneticsProvider = {
  language: "fr",
  label: "IPA",
  granularity: "word",
  async convert(text) {
    return buildWordRuns("fr", text, ipaFrench);
  },
};
