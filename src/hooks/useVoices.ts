"use client";

import { useEffect, useState } from "react";
import {
  fetchAzureVoices,
  resolveAzureSpeechConfig,
  type AzureVoice,
} from "@/lib/tts/azure";
import type { AzureServiceConfig } from "@/types";

/** Normalized voice option shown in the reader's voice picker */
export interface VoiceOption {
  /** Browser voiceURI or Azure voice short name */
  id: string;
  name: string;
  lang: string;
}

/** Loads the browser's speech synthesis voices (async in most browsers) */
export function useVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", load);
    };
  }, []);

  return voices;
}

/** Voices matching a BCP-47 tag, e.g. "es-ES" matches es-ES*, es-MX, ... */
export function voicesForLanguage(
  voices: SpeechSynthesisVoice[],
  ttsLang: string
): SpeechSynthesisVoice[] {
  return voices.filter((voice) =>
    matchesLocale(voice.lang.replace("_", "-"), ttsLang)
  );
}

/** Azure neural voices for the configured key, loaded when enabled */
export function useAzureVoices(
  settings: AzureServiceConfig | undefined,
  enabled: boolean
): AzureVoice[] {
  const [voices, setVoices] = useState<AzureVoice[]>([]);

  useEffect(() => {
    if (!enabled) return;
    const config = resolveAzureSpeechConfig(settings);
    if (!config.key || !config.region) return;
    const controller = new AbortController();
    fetchAzureVoices(config, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setVoices(result);
      })
      .catch(() => {
        // Voices are optional; the default voice per language is used
      });
    return () => controller.abort();
  }, [enabled, settings]);

  return voices;
}

/** Azure voices matching a BCP-47 tag */
export function azureVoicesForLanguage(
  voices: AzureVoice[],
  ttsLang: string
): AzureVoice[] {
  return voices.filter((voice) => matchesLocale(voice.Locale, ttsLang));
}

function matchesLocale(locale: string, ttsLang: string): boolean {
  const primary = ttsLang.split("-")[0].toLowerCase();
  const lang = locale.toLowerCase();
  return (
    lang === ttsLang.toLowerCase() ||
    lang.startsWith(`${primary}-`) ||
    lang === primary
  );
}

