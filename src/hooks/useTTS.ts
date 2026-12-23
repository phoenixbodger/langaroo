"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type TTSStatus = "idle" | "speaking" | "paused";

export interface TTSHighlight {
  sentenceIndex: number;
  /** Start offset of the current word inside the sentence */
  charStart: number;
  /** End offset (exclusive) */
  charEnd: number;
}

interface UseTTSOptions {
  /** BCP-47 language tag, e.g. "es-ES" */
  lang: string;
  rate: number;
  pitch: number;
  voiceURI?: string;
}

/**
 * Web Speech API controller that speaks a list of sentences one utterance at
 * a time and reports word boundary events so the UI can highlight the word
 * being spoken.
 */
export function useTTS({ lang, rate, pitch, voiceURI }: UseTTSOptions) {
  const [status, setStatus] = useState<TTSStatus>("idle");
  const [highlight, setHighlight] = useState<TTSHighlight | null>(null);
  const [supported, setSupported] = useState(false);

  const sentencesRef = useRef<string[]>([]);
  const indexRef = useRef(0);
  const generationRef = useRef(0);
  const settingsRef = useRef({ lang, rate, pitch, voiceURI });

  useEffect(() => {
    settingsRef.current = { lang, rate, pitch, voiceURI };
  }, [lang, rate, pitch, voiceURI]);

  useEffect(() => {
    setSupported(
      typeof window !== "undefined" && "speechSynthesis" in window
    );
    return () => {
      generationRef.current += 1;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const finish = useCallback(() => {
    setStatus("idle");
    setHighlight(null);
    indexRef.current = 0;
  }, []);

  const speakSentence = useCallback(
    function speak(index: number) {
      const sentences = sentencesRef.current;
      if (index < 0 || index >= sentences.length) {
        finish();
        return;
      }
      indexRef.current = index;
      const text = sentences[index];
      const current = settingsRef.current;

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = current.lang;
      utterance.rate = current.rate;
      utterance.pitch = current.pitch;

      if (current.voiceURI) {
        const voice = window.speechSynthesis
          .getVoices()
          .find((candidate) => candidate.voiceURI === current.voiceURI);
        if (voice) utterance.voice = voice;
      }

      const generation = generationRef.current;

      utterance.onboundary = (event) => {
        if (generation !== generationRef.current) return;
        if (event.name && event.name !== "word") return;
        const start = event.charIndex;
        let length = (event as SpeechSynthesisEvent & { charLength?: number })
          .charLength;
        if (!length) {
          const rest = text.slice(start);
          const match = rest.match(/^[\p{L}\p{M}\p{N}'’\-]+/u);
          length = match ? match[0].length : 1;
        }
        setHighlight({
          sentenceIndex: index,
          charStart: start,
          charEnd: start + length,
        });
      };

      utterance.onend = () => {
        if (generation !== generationRef.current) return;
        const next = indexRef.current + 1;
        if (next < sentencesRef.current.length) {
          setHighlight(null);
          speak(next);
        } else {
          finish();
        }
      };

      utterance.onerror = (event) => {
        if (generation !== generationRef.current) return;
        const error = (event as SpeechSynthesisErrorEvent).error;
        // "canceled"/"interrupted" are expected when stopping or restarting
        if (error !== "canceled" && error !== "interrupted") {
          console.warn("[langaroo] Speech synthesis error:", error);
          finish();
        }
      };

      window.speechSynthesis.speak(utterance);
      setStatus("speaking");
      // Mark the sentence as active immediately so UIs highlight/scroll even
      // in browsers that never fire word boundary events.
      setHighlight({ sentenceIndex: index, charStart: 0, charEnd: 0 });
    },
    [finish]
  );

  /** Start speaking from a sentence index (0 by default) */
  const speak = useCallback(
    (sentences: string[], fromIndex = 0) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }
      generationRef.current += 1;
      window.speechSynthesis.cancel();
      sentencesRef.current = sentences;
      setHighlight(null);
      speakSentence(fromIndex);
    },
    [speakSentence]
  );

  const stop = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    generationRef.current += 1;
    window.speechSynthesis.cancel();
    setStatus("idle");
    setHighlight(null);
    indexRef.current = 0;
  }, []);

  const pause = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    window.speechSynthesis.pause();
    setStatus("paused");
  }, []);

  const resume = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    window.speechSynthesis.resume();
    setStatus("speaking");
  }, []);

  const currentIndex = highlight?.sentenceIndex ?? null;

  return {
    supported,
    status,
    highlight,
    currentIndex,
    speak,
    stop,
    pause,
    resume,
  };
}
