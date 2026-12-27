"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  azureTicksToSeconds,
  buildAzureHighlightTimeline,
  buildAzureSsml,
  highlightAtTime,
  loadSpeechSdk,
  mapAzureWordBoundary,
  resolveAzureVoice,
  type AzureHighlightEvent,
} from "@/lib/tts/azure";
import type { ResolvedTTSEngine } from "@/lib/tts/engine";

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
  /** Browser voice URI or Azure voice short name, depending on the backend */
  voiceURI?: string;
  /** Backend chosen for this session; null disables speech */
  backend: ResolvedTTSEngine | null;
  /** Azure Speech key + region, used when the backend is "azure" */
  azure?: { key: string; region: string } | null;
  /** Called once when Azure Speech fails and the browser voices take over */
  onBackendError?: (message: string) => void;
}

/**
 * Playback state for ONE sentence. The Speech SDK closes the audio destination
 * at the end of every synthesis turn (SynthesisTurn.onComplete), so a session
 * cannot be reused for the next sentence.
 */
interface AzureSession {
  synthesizer: import("microsoft-cognitiveservices-speech-sdk").SpeechSynthesizer;
  speaker: import("microsoft-cognitiveservices-speech-sdk").SpeakerAudioDestination;
  cancelWait: (() => void) | null;
  /** Stops the highlight animation loop for this sentence */
  stopHighlight: (() => void) | null;
}

/**
 * Speech controller that speaks a list of sentences one at a time and reports
 * word boundary events so the UI can highlight the word being spoken.
 * Uses Azure Speech (SDK loaded on demand) or the browser's Web Speech API,
 * falling back to the browser voices when Azure fails.
 */
export function useTTS({
  lang,
  rate,
  pitch,
  voiceURI,
  backend,
  azure,
  onBackendError,
}: UseTTSOptions) {
  const [status, setStatus] = useState<TTSStatus>("idle");
  const [highlight, setHighlight] = useState<TTSHighlight | null>(null);
  const [supported, setSupported] = useState(false);

  const sentencesRef = useRef<string[]>([]);
  const indexRef = useRef(0);
  const generationRef = useRef(0);
  const settingsRef = useRef({ lang, rate, pitch, voiceURI, backend, azure });
  const browserSupportedRef = useRef(false);
  const azureFailedRef = useRef(false);
  const azureSessionRef = useRef<AzureSession | null>(null);
  const onBackendErrorRef = useRef(onBackendError);
  const lastBackendRef = useRef<ResolvedTTSEngine | null>(backend);

  const disposeAzureSession = useCallback(() => {
    const session = azureSessionRef.current;
    azureSessionRef.current = null;
    if (!session) return;
    try {
      session.stopHighlight?.();
    } catch {
      // ignore
    }
    try {
      session.cancelWait?.();
    } catch {
      // ignore
    }
    try {
      session.speaker.pause();
    } catch {
      // ignore
    }
    try {
      session.synthesizer.close();
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    settingsRef.current = { lang, rate, pitch, voiceURI, backend, azure };
  }, [lang, rate, pitch, voiceURI, backend, azure]);

  useEffect(() => {
    onBackendErrorRef.current = onBackendError;
  }, [onBackendError]);

  useEffect(() => {
    if (lastBackendRef.current !== backend) {
      lastBackendRef.current = backend;
      azureFailedRef.current = false;
      if (backend !== "azure") disposeAzureSession();
    }
  }, [backend, disposeAzureSession]);

  useEffect(() => {
    browserSupportedRef.current =
      typeof window !== "undefined" && "speechSynthesis" in window;
    setSupported(
      backend !== null && (backend !== "browser" || browserSupportedRef.current)
    );
    return () => {
      generationRef.current += 1;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      disposeAzureSession();
    };
  }, [backend, disposeAzureSession]);

  // Warm the SDK so the first Play starts inside the click gesture
  useEffect(() => {
    if (backend === "azure") {
      void loadSpeechSdk().catch(() => {});
    }
  }, [backend]);

  const finish = useCallback(() => {
    setStatus("idle");
    setHighlight(null);
    indexRef.current = 0;
  }, []);

  const speakBrowserSentence = useCallback(
    function speakBrowserSentence(index: number) {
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
          speakBrowserSentence(next);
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

  const speakAzureSentence = useCallback(
    async (index: number, generation: number) => {
      const sentences = sentencesRef.current;
      if (index < 0 || index >= sentences.length) {
        finish();
        return;
      }
      indexRef.current = index;
      const text = sentences[index];
      const current = settingsRef.current;
      const config = current.azure;
      if (!config?.key || !config.region) {
        finish();
        return;
      }

      try {
        const sdk = await loadSpeechSdk();
        if (generation !== generationRef.current) return;

        // The SDK closes the speaker at the end of each synthesis turn, so
        // every sentence gets its own speaker + synthesizer. Reusing them made
        // the second sentence silent and stopped the article after one line.
        disposeAzureSession();
        const speechConfig = sdk.SpeechConfig.fromSubscription(
          config.key,
          config.region
        );
        const speaker = new sdk.SpeakerAudioDestination();
        const synthesizer = new sdk.SpeechSynthesizer(
          speechConfig,
          sdk.AudioConfig.fromSpeakerOutput(speaker)
        );

        const voice = resolveAzureVoice(current.voiceURI, current.lang);
        const ssml = buildAzureSsml({
          text,
          lang: current.lang,
          voice,
          rate: current.rate,
          pitch: current.pitch,
        });

        // Word boundary events arrive while the audio is still being
        // synthesized, ahead of playback. Collect their audio offsets and
        // highlight from the speaker's actual playback position instead.
        const boundaries: AzureHighlightEvent[] = [];
        synthesizer.wordBoundary = (_sender, event) => {
          if (generation !== generationRef.current) return;
          if (
            event.boundaryType !== undefined &&
            event.boundaryType !== sdk.SpeechSynthesisBoundaryType.Word
          ) {
            return;
          }
          const mapped = mapAzureWordBoundary(ssml, {
            textOffset: event.textOffset,
            wordLength: event.wordLength,
            text: event.text,
          });
          if (!mapped) return;
          boundaries.push({
            timeSeconds: azureTicksToSeconds(event.audioOffset),
            charStart: mapped.charStart,
            charEnd: mapped.charEnd,
          });
        };

        const session: AzureSession = {
          synthesizer,
          speaker,
          cancelWait: null,
          stopHighlight: null,
        };
        azureSessionRef.current = session;

        setStatus("speaking");
        setHighlight({ sentenceIndex: index, charStart: 0, charEnd: 0 });

        let timeline = buildAzureHighlightTimeline(boundaries);
        let timelineCount = 0;
        let lastStart = 0;
        let lastEnd = 0;
        let frame: number | null = null;
        const step = () => {
          if (generation !== generationRef.current) return;
          if (boundaries.length !== timelineCount) {
            timeline = buildAzureHighlightTimeline(boundaries);
            timelineCount = boundaries.length;
          }
          const now = speaker.currentTime;
          const range = now >= 0 ? highlightAtTime(timeline, now) : null;
          const charStart = range?.charStart ?? 0;
          const charEnd = range?.charEnd ?? 0;
          if (charStart !== lastStart || charEnd !== lastEnd) {
            lastStart = charStart;
            lastEnd = charEnd;
            setHighlight({ sentenceIndex: index, charStart, charEnd });
          }
          frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        session.stopHighlight = () => {
          if (frame !== null) cancelAnimationFrame(frame);
          frame = null;
          session.stopHighlight = null;
        };

        await new Promise<void>((resolve, reject) => {
          let settled = false;
          let synthesisTimer: ReturnType<typeof setTimeout> | null = null;
          let playbackTimer: ReturnType<typeof setTimeout> | null = null;
          const clearTimers = () => {
            if (synthesisTimer !== null) clearTimeout(synthesisTimer);
            if (playbackTimer !== null) clearTimeout(playbackTimer);
            synthesisTimer = null;
            playbackTimer = null;
          };
          const settle = (error?: Error) => {
            if (settled) return;
            settled = true;
            clearTimers();
            session.cancelWait = null;
            if (error) reject(error);
            else resolve();
          };

          session.cancelWait = () => settle();
          speaker.onAudioEnd = () => settle();
          synthesisTimer = setTimeout(
            () => settle(new Error("Azure Speech synthesis timed out.")),
            30000
          );

          synthesizer.speakSsmlAsync(
            ssml.ssml,
            (result) => {
              if (
                result.reason === sdk.ResultReason.SynthesizingAudioCompleted
              ) {
                if (synthesisTimer !== null) clearTimeout(synthesisTimer);
                synthesisTimer = null;
                if (settled) return;
                // If the speaker never reports the end of playback, move on
                // instead of hanging on this sentence forever.
                const audioSeconds = Math.max(
                  azureTicksToSeconds(result.audioDuration ?? 0),
                  0
                );
                playbackTimer = setTimeout(
                  () => settle(),
                  Math.max(20000, audioSeconds * 1500 + 5000)
                );
                return;
              }
              const canceled = sdk.CancellationDetails.fromResult(result);
              settle(
                new Error(
                  canceled.errorDetails || "Azure Speech synthesis failed."
                )
              );
            },
            (error) =>
              settle(new Error(error || "Azure Speech synthesis failed."))
          );
        });

        session.stopHighlight?.();
        if (generation !== generationRef.current) return;
        disposeAzureSession();

        const next = indexRef.current + 1;
        if (next < sentencesRef.current.length) {
          setHighlight(null);
          void speakAzureSentence(next, generation);
        } else {
          finish();
        }
      } catch (error) {
        if (generation !== generationRef.current) return;
        disposeAzureSession();
        console.warn("[langaroo] Azure speech failed:", error);
        azureFailedRef.current = true;
        const detail = error instanceof Error ? error.message : "";
        onBackendErrorRef.current?.(
          detail
            ? `Azure Speech failed (${detail}) — using the browser voices instead.`
            : "Azure Speech failed — using the browser voices instead."
        );
        if (browserSupportedRef.current) {
          speakBrowserSentence(index);
        } else {
          finish();
        }
      }
    },
    [disposeAzureSession, finish, speakBrowserSentence]
  );

  /** Start speaking from a sentence index (0 by default) */
  const speak = useCallback(
    (sentences: string[], fromIndex = 0) => {
      generationRef.current += 1;
      const generation = generationRef.current;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      disposeAzureSession();
      sentencesRef.current = sentences;
      setHighlight(null);
      if (sentences.length === 0) {
        finish();
        return;
      }

      const requested = settingsRef.current.backend;
      let effective: ResolvedTTSEngine | null = requested;
      if (requested === "azure" && azureFailedRef.current) {
        effective = browserSupportedRef.current ? "browser" : null;
      }
      if (effective === "browser" && !browserSupportedRef.current) {
        effective = null;
      }

      if (effective === "azure") {
        void speakAzureSentence(fromIndex, generation);
      } else if (effective === "browser") {
        speakBrowserSentence(fromIndex);
      }
    },
    [disposeAzureSession, finish, speakAzureSentence, speakBrowserSentence]
  );

  const azureActive = () =>
    settingsRef.current.backend === "azure" &&
    !azureFailedRef.current &&
    azureSessionRef.current !== null;

  const stop = useCallback(() => {
    generationRef.current += 1;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    disposeAzureSession();
    setStatus("idle");
    setHighlight(null);
    indexRef.current = 0;
  }, [disposeAzureSession]);

  const pause = useCallback(() => {
    if (azureActive()) {
      try {
        azureSessionRef.current?.speaker.pause();
      } catch {
        // ignore
      }
      setStatus("paused");
      return;
    }
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    window.speechSynthesis.pause();
    setStatus("paused");
  }, []);

  const resume = useCallback(() => {
    if (azureActive()) {
      azureSessionRef.current?.speaker.resume();
      setStatus("speaking");
      return;
    }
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
