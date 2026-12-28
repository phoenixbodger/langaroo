"use client";

import { useCallback, useEffect, useState } from "react";
import { useHydrated } from "@/hooks/useHydrated";
import {
  convertChineseScript,
  isChineseScriptActive,
  isConverterLoaded,
  loadChineseConverter,
} from "@/lib/chinese";
import { useSettingsStore } from "@/stores/settings-store";
import type { ChineseScript, LanguageCode } from "@/types";

export interface ChineseScriptDisplay {
  /** Effective script for this text (always "original" for non-Chinese) */
  script: ChineseScript;
  /** Synchronous conversion; returns the text unchanged until loaded */
  convert: (text: string) => string;
  /** True while the converter chunk is being fetched */
  loading: boolean;
  setChineseScript: (script: ChineseScript) => void;
}

/**
 * Applies the persisted Chinese script preference to displayed text.
 * Works for the reader, vocabulary/flashcards and lesson views: the preference
 * lives in the settings store (guarded by hydration) and the OpenCC
 * dictionaries are fetched lazily the first time a Chinese text needs them.
 */
export function useChineseScript(language: LanguageCode): ChineseScriptDisplay {
  const hydrated = useHydrated();
  const preference = useSettingsStore(
    (state) => state.chineseScript ?? "original"
  );
  const setChineseScript = useSettingsStore((state) => state.setChineseScript);

  const script: ChineseScript =
    hydrated && language === "zh" ? preference : "original";

  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isChineseScriptActive(language, script) || isConverterLoaded(script)) {
      setReady(true);
      return;
    }
    let cancelled = false;
    setReady(false);
    void loadChineseConverter(script).then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [language, script]);

  const convert = useCallback(
    (text: string) =>
      ready || isConverterLoaded(script)
        ? convertChineseScript(text, script)
        : text,
    [ready, script]
  );

  return {
    script,
    convert,
    loading: isChineseScriptActive(language, script) && !ready,
    setChineseScript,
  };
}
