"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { convertToPhonetics } from "@/lib/phonetics";
import {
  getCachedPhonetics,
  phoneticsCacheKey,
  setCachedPhonetics,
} from "@/lib/db/phonetics-cache";
import type { LanguageCode, PhoneticsResult } from "@/types";

/**
 * Converts a list of sentences to phonetic runs for a language.
 * Results are null while computing; callers should render identity runs as
 * a fallback until then. Results are cached in IndexedDB so reopening an
 * article does not recompute phonetics (especially helpful for Japanese).
 */
export function useSentencePhonetics(
  sentences: string[],
  language: LanguageCode
): { results: PhoneticsResult[] | null; loading: boolean } {
  const [results, setResults] = useState<PhoneticsResult[] | null>(null);
  const [loading, setLoading] = useState(false);

  const sentencesRef = useRef(sentences);
  sentencesRef.current = sentences;

  const key = useMemo(
    () => `${language}:${sentences.join("\u0001")}`,
    [language, sentences]
  );

  useEffect(() => {
    let cancelled = false;
    setResults(null);
    setLoading(true);
    (async () => {
      try {
        const current = sentencesRef.current;
        const converted: PhoneticsResult[] = [];
        for (const sentence of current) {
          const cacheKey = phoneticsCacheKey(language, sentence);
          const cached = await getCachedPhonetics(cacheKey).catch(() => undefined);
          if (cached) {
            converted.push({
              language,
              runs: cached,
              granularity: "word",
            });
            continue;
          }
          const result = await convertToPhonetics(language, sentence);
          converted.push(result);
          // Only persist results that actually contain phonetics
          if (result.runs.some((run) => run.phonetic)) {
            void setCachedPhonetics(cacheKey, result.runs).catch(() => {});
          }
        }
        if (!cancelled) setResults(converted);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, language]);

  return { results, loading };
}
