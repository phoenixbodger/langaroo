"use client";

import { useEffect, useState } from "react";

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
  const primary = ttsLang.split("-")[0].toLowerCase();
  return voices.filter((voice) => {
    const lang = voice.lang.toLowerCase().replace("_", "-");
    return lang === ttsLang.toLowerCase() || lang.startsWith(`${primary}-`) || lang === primary;
  });
}
