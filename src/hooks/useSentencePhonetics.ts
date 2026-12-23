"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { convertToPhonetics } from "@/lib/phonetics";
import type { LanguageCode, PhoneticsResult } from "@/types";

/**
 * Converts a list of sentences to phonetic runs for a language.
 * Results are null while computing; callers should render identity runs as
 * a fallback until then.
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
          converted.push(await convertToPhonetics(language, sentence));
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
