"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { chatCompletion, isAIConfigured } from "@/lib/ai/client";
import {
  buildTranslationMessages,
  parseTranslationResponse,
} from "@/lib/ai/prompts";
import { DEFAULT_SETTINGS, TRANSLATION_TARGETS } from "@/lib/constants";
import {
  getCachedTranslations,
  setCachedTranslation,
  translationCacheKey,
} from "@/lib/db/translation-cache";
import {
  isAzureTranslationUnavailable,
  resolveAzureTranslatorConfig,
  translateWithAzure,
} from "@/lib/translation/azure";
import {
  isLocalAIBaseUrl,
  resolveTranslationEngines,
  type ResolvedTranslationEngine,
} from "@/lib/translation/engine";
import {
  isOnDeviceTranslatorSupported,
  OnDeviceTranslationError,
  translateOnDevice,
} from "@/lib/translation/on-device";
import { useSettingsStore } from "@/stores/settings-store";
import { useSyncStore } from "@/stores/sync-store";
import type { LanguageCode } from "@/types";
import { simpleHash } from "@/lib/utils";

/** Sentences per AI request — keeps prompts short and within context limits */
const TRANSLATION_BATCH_SIZE = 40;

/**
 * Signature of the Azure Translator config that failed with an auth, quota or
 * rate-limit error this session, plus the message to show if no fallback
 * engine is available. "Auto" translation skips Azure while the current config
 * matches it, so a rejected key does not cause a request for every sentence
 * and hovered word. Cleared on retry or a config change.
 */
let azureUnavailableSignature: string | null = null;
let azureUnavailableMessage: string | null = null;

interface UseSentenceTranslationOptions {
  sentences: string[];
  language: LanguageCode;
  /** Target language code, e.g. "en" */
  target: string;
  enabled: boolean;
}

export interface SentenceTranslationState {
  translations: Array<string | undefined> | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
  /** Engine used for the most recent translation attempt */
  engine: ResolvedTranslationEngine | null;
  /** Fraction (0..1) while an on-device model is downloading */
  downloadProgress: number | null;
  /** True when no engine is available for the selected translation setting */
  noEngine: boolean;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Could not translate the text.";
}

/** Prefer an actionable on-device hint over the fallback engine's error */
function pickTranslationError(errors: unknown[]): unknown {
  const actionable = errors.find(
    (error) =>
      error instanceof OnDeviceTranslationError &&
      (error.code === "not-allowed" || error.code === "network")
  );
  return actionable ?? errors[0];
}

/**
 * Translates a list of sentences with the configured AI provider and/or the
 * browser's on-device translator. Results are cached per sentence in
 * IndexedDB, so previously translated articles (and individual sentences)
 * remain available offline.
 */
export function useSentenceTranslation({
  sentences,
  language,
  target,
  enabled,
}: UseSentenceTranslationOptions): SentenceTranslationState {
  const aiSettings = useSettingsStore((state) => state.ai);
  const translationEngine = useSettingsStore(
    (state) => state.translationEngine ?? "auto"
  );
  const azureTranslator = useSettingsStore(
    (state) => state.azureTranslator ?? DEFAULT_SETTINGS.azureTranslator
  );
  const chineseScript = useSettingsStore(
    (state) => state.chineseScript ?? "original"
  );
  const online = useSyncStore((state) => state.online);
  const [translations, setTranslations] = useState<
    Array<string | undefined> | null
  >(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [engine, setEngine] = useState<ResolvedTranslationEngine | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [failedAzureSignature, setFailedAzureSignature] = useState<
    string | null
  >(azureUnavailableSignature);
  const [failedAzureMessage, setFailedAzureMessage] = useState<string | null>(
    azureUnavailableMessage
  );

  const retry = useCallback(() => {
    azureUnavailableSignature = null;
    azureUnavailableMessage = null;
    setFailedAzureSignature(null);
    setFailedAzureMessage(null);
    setAttempt((count) => count + 1);
  }, []);

  const key = useMemo(
    () => `${language}:${target}:${sentences.join("\u0001")}`,
    [language, target, sentences]
  );

  const targetLabel = useMemo(
    () =>
      TRANSLATION_TARGETS.find((item) => item.code === target)?.label ?? target,
    [target]
  );

  const aiReady = isAIConfigured(aiSettings);
  const localAI = isLocalAIBaseUrl(aiSettings.baseUrl);
  const onDeviceSupported = isOnDeviceTranslatorSupported();
  const azureConfig = useMemo(
    () => resolveAzureTranslatorConfig(azureTranslator),
    [azureTranslator]
  );
  // Changing the key or region clears a previous Azure failure
  const azureSignature = useMemo(
    () => `${azureConfig.region}:${simpleHash(azureConfig.key)}`,
    [azureConfig]
  );
  // "Auto" stops trying Azure after an auth/quota/rate-limit error this
  // session; the explicit "Azure" choice still reports the real error.
  const azureBlocked =
    translationEngine === "auto" && failedAzureSignature === azureSignature;
  const azureBlockedMessage = azureBlocked ? failedAzureMessage : null;
  const azureReady = Boolean(azureConfig.key) && !azureBlocked;
  const engines = useMemo(
    () =>
      resolveTranslationEngines({
        preference: translationEngine,
        azureReady,
        aiReady,
        online,
        localAI,
        onDeviceSupported,
      }),
    [translationEngine, azureReady, aiReady, online, localAI, onDeviceSupported]
  );

  useEffect(() => {
    if (!enabled || sentences.length === 0) {
      setTranslations(null);
      setLoading(false);
      setError(null);
      setEngine(null);
      setDownloadProgress(null);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    setTranslations(null);
    setLoading(true);
    setError(null);
    setEngine(null);
    setDownloadProgress(null);

    async function translateWithAI(
      batch: string[],
      signal: AbortSignal
    ): Promise<string[]> {
      const translated: string[] = [];
      for (
        let start = 0;
        start < batch.length;
        start += TRANSLATION_BATCH_SIZE
      ) {
        const chunk = batch.slice(start, start + TRANSLATION_BATCH_SIZE);
        const raw = await chatCompletion({
          settings: {
            ...aiSettings,
            // Keep translations deterministic regardless of the chat setting
            temperature: Math.min(aiSettings.temperature, 0.2),
          },
          messages: buildTranslationMessages(language, chunk, targetLabel),
          signal,
        });
        const parsed = parseTranslationResponse(raw, chunk.length);
        if (!parsed) {
          throw new Error(
            "The AI did not return a usable translation. Please try again."
          );
        }
        translated.push(...parsed);
      }
      return translated;
    }

    (async () => {
      try {
        const results: Array<string | undefined> = await getCachedTranslations(
          sentences.map((sentence) =>
            translationCacheKey(language, target, sentence)
          )
        ).catch(() => sentences.map(() => undefined));

        const missing = sentences
          .map((sentence, index) => ({ sentence, index }))
          .filter(({ index }) => results[index] === undefined);

        if (missing.length === 0) {
          if (cancelled) return;
          setTranslations(results);
          setLoading(false);
          return;
        }

        if (engines.length === 0) {
          // The reader shows setup guidance when no engine is available;
          // when Azure was rejected and nothing can fall back, show why.
          if (cancelled) return;
          setTranslations(
            results.some((value) => value !== undefined) ? results : null
          );
          setError(azureBlockedMessage);
          setLoading(false);
          return;
        }

        const missingSentences = missing.map((item) => item.sentence);
        const errors: unknown[] = [];
        let usedEngine: ResolvedTranslationEngine | null = null;

        for (const candidate of engines) {
          if (cancelled) return;
          setEngine(candidate);
          setDownloadProgress(null);
          try {
            const translated =
              candidate === "azure"
                ? await translateWithAzure(missingSentences, {
                    source: language,
                    target,
                    chineseScript,
                    config: azureConfig,
                    signal: controller.signal,
                  })
                : candidate === "ai"
                  ? await translateWithAI(missingSentences, controller.signal)
                  : await translateOnDevice(missingSentences, {
                      source: language,
                      target,
                      signal: controller.signal,
                      onProgress: (progress) => {
                        if (!cancelled) setDownloadProgress(progress);
                      },
                    });
            if (cancelled) return;
            missing.forEach((item, index) => {
              const value = translated[index];
              results[item.index] = value;
              void setCachedTranslation(
                translationCacheKey(language, target, item.sentence),
                value
              ).catch(() => {});
            });
            usedEngine = candidate;
            break;
          } catch (caught) {
            if (cancelled) return;
            if ((caught as Error | undefined)?.name === "AbortError") return;
            if (
              candidate === "azure" &&
              isAzureTranslationUnavailable(caught)
            ) {
              azureUnavailableSignature = azureSignature;
              azureUnavailableMessage = errorMessage(caught);
              setFailedAzureSignature(azureSignature);
              setFailedAzureMessage(azureUnavailableMessage);
              // In "auto" the effect reruns with Azure excluded and moves on
              // to the remaining engines; stop this run to avoid a double fetch.
              if (translationEngine === "auto") return;
            }
            errors.push(caught);
          }
        }

        if (cancelled) return;
        const hasResults = results.some((value) => value !== undefined);
        setTranslations(hasResults ? results : null);
        setDownloadProgress(null);
        setLoading(false);

        if (usedEngine) {
          setEngine(usedEngine);
          return;
        }
        setError(
          errorMessage(
            errors.length > 0
              ? pickTranslationError(errors)
              : new Error("Could not translate the text.")
          )
        );
        setEngine(null);
      } catch (caught) {
        if (cancelled) return;
        if ((caught as Error | undefined)?.name === "AbortError") return;
        console.error("Translation failed", caught);
        setError(errorMessage(caught));
        setTranslations(null);
        setEngine(null);
        setDownloadProgress(null);
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    key,
    enabled,
    attempt,
    engines,
    aiSettings,
    azureBlockedMessage,
    azureConfig,
    azureSignature,
    chineseScript,
    language,
    target,
    targetLabel,
    translationEngine,
    sentences,
  ]);

  return {
    translations,
    loading,
    error,
    retry,
    engine,
    downloadProgress,
    noEngine: engines.length === 0 && !azureBlockedMessage,
  };
}
