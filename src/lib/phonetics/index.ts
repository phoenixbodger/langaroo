import type { LanguageCode, PhoneticsProvider, PhoneticsResult } from "@/types";
import { buildIdentityRuns } from "./token";
import { chineseProvider } from "./chinese";
import { japaneseProvider } from "./japanese";
import { koreanProvider } from "./korean";
import { arabicProvider } from "./arabic";
import { hindiProvider } from "./hindi";
import { greekProvider } from "./greek";
import { russianProvider, ukrainianProvider } from "./cyrillic";
import { frenchProvider } from "./french";
import { italianProvider } from "./italian";
import { spanishProvider } from "./spanish";
import { portugueseProvider } from "./portuguese";

const PROVIDERS: Record<LanguageCode, PhoneticsProvider> = {
  zh: chineseProvider,
  ja: japaneseProvider,
  ko: koreanProvider,
  ar: arabicProvider,
  hi: hindiProvider,
  el: greekProvider,
  ru: russianProvider,
  uk: ukrainianProvider,
  fr: frenchProvider,
  it: italianProvider,
  es: spanishProvider,
  pt: portugueseProvider,
};

/** In-memory cache; phonetics for a sentence never change */
const resultCache = new Map<string, PhoneticsResult>();
const MAX_CACHE_ENTRIES = 2000;

export function getPhoneticsProvider(language: LanguageCode): PhoneticsProvider {
  return PROVIDERS[language];
}

/**
 * Convert text into phonetic runs. Never throws: on failure (e.g. the
 * Japanese dictionary could not be loaded) it falls back to identity runs so
 * the reader can still render and highlight words.
 */
export async function convertToPhonetics(
  language: LanguageCode,
  text: string
): Promise<PhoneticsResult> {
  if (!text.trim()) {
    return {
      language,
      runs: [{ text, phonetic: "", isWord: false }],
      granularity: "word",
    };
  }

  const cacheKey = `${language}:${text}`;
  const cached = resultCache.get(cacheKey);
  if (cached) return cached;

  try {
    const result = await PROVIDERS[language].convert(text);
    const joined = result.runs.map((run) => run.text).join("");
    if (joined !== text || result.runs.length === 0) {
      // Providers must preserve the original text exactly; otherwise the
      // highlight offsets would not line up.
      return buildIdentityRuns(language, text);
    }
    if (resultCache.size >= MAX_CACHE_ENTRIES) resultCache.clear();
    resultCache.set(cacheKey, result);
    return result;
  } catch (error) {
    console.warn(`[langaroo] Phonetics conversion failed for "${language}"`, error);
    return buildIdentityRuns(language, text);
  }
}

/**
 * Phonetics for a single word or short phrase, e.g. to prefill a vocabulary
 * entry. Returns an empty string when no phonetic transcription is available.
 */
export async function suggestWordPhonetics(
  language: LanguageCode,
  text: string
): Promise<string> {
  const value = text.trim();
  if (!value) return "";
  const result = await convertToPhonetics(language, value);
  return result.runs
    .filter((run) => run.isWord && run.phonetic)
    .map((run) => run.phonetic)
    .join(" ")
    .trim();
}

export { buildIdentityRuns };
