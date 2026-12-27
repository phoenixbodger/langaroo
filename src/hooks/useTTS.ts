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

type AzureSynthesizer =
  import("microsoft-cognitiveservices-speech-sdk").SpeechSynthesizer;

/** Synthesized audio for one sentence plus its word timing */
interface AzureClip {
  /** Blob URL of the synthesized MP3, revoked once played */
  url: string;
  boundaries: AzureHighlightEvent[];
  durationSeconds: number;
}

interface AzurePrefetch {
  generation: number;
  index: number;
  promise: Promise<AzureClip | null>;
}

/**
 * Azure reported "synthesis completed" but returned no audio bytes. This
 * happens for sentences with nothing pronounceable (and occasionally as a
 * transient service hiccup), so the sentence is skipped instead of abandoning
 * Azure Speech for the rest of the article.
 */
class AzureNoAudioError extends Error {
  constructor() {
    super("Azure Speech returned no audio.");
    this.name = "AzureNoAudioError";
  }
}

/** Playback state for the sentence currently being spoken */
interface AzureSession {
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
  const azurePrefetchRef = useRef<AzurePrefetch | null>(null);
  const noAudioStreakRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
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
      audioRef.current?.pause();
    } catch {
      // ignore
    }
  }, []);

  /** Drop the prefetched next sentence and release its Blob URL */
  const clearAzurePrefetch = useCallback(() => {
    const pending = azurePrefetchRef.current;
    azurePrefetchRef.current = null;
    if (!pending) return;
    void pending.promise.then((clip) => {
      if (clip) URL.revokeObjectURL(clip.url);
    });
  }, []);

  /** One reusable HTMLAudioElement plays every Azure sentence */
  const getAudio = useCallback((): HTMLAudioElement | null => {
    if (typeof window === "undefined") return null;
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.preload = "auto";
    }
    return audioRef.current;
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
      if (backend !== "azure") {
        clearAzurePrefetch();
        disposeAzureSession();
      }
    }
  }, [backend, clearAzurePrefetch, disposeAzureSession]);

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
      clearAzurePrefetch();
      disposeAzureSession();
    };
  }, [backend, clearAzurePrefetch, disposeAzureSession]);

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

  const synthesizeAzureSentenceOnce = useCallback(
    async (index: number, generation: number): Promise<AzureClip | null> => {
      const sentences = sentencesRef.current;
      if (index < 0 || index >= sentences.length) return null;
      const text = sentences[index];
      const current = settingsRef.current;
      const config = current.azure;
      if (!config?.key || !config.region) return null;

      const sdk = await loadSpeechSdk();
      if (generation !== generationRef.current) return null;

      const speechConfig = sdk.SpeechConfig.fromSubscription(
        config.key,
        config.region
      );
      speechConfig.speechSynthesisOutputFormat =
        sdk.SpeechSynthesisOutputFormat.Audio24Khz48KBitRateMonoMp3;

      const voice = resolveAzureVoice(current.voiceURI, current.lang);
      const ssml = buildAzureSsml({
        text,
        lang: current.lang,
        voice,
        rate: current.rate,
        pitch: current.pitch,
      });

      // Word boundary events arrive while the audio is still being
      // synthesized, ahead of playback; collect their audio offsets so the
      // highlight can follow the real playback position later.
      const boundaries: AzureHighlightEvent[] = [];
      const output: { audio?: ArrayBuffer; durationTicks?: number } = {};
      let synthesizer: AzureSynthesizer | null = null;
      try {
        // Passing null (not undefined) skips the default speaker output so the
        // SDK returns the audio bytes in result.audioData instead of streaming
        // them through MediaSource, whose end-of-playback event proved
        // unreliable (the speaker never reported onAudioEnd).
        synthesizer = new sdk.SpeechSynthesizer(speechConfig, null);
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

        await new Promise<void>((resolve, reject) => {
          let settled = false;
          const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            reject(new Error("Azure Speech synthesis timed out."));
          }, 30000);
          const settle = (error?: Error) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (error) reject(error);
            else resolve();
          };
          synthesizer!.speakSsmlAsync(
            ssml.ssml,
            (result) => {
              if (
                result.reason === sdk.ResultReason.SynthesizingAudioCompleted
              ) {
                output.audio = result.audioData;
                output.durationTicks = result.audioDuration;
                settle();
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

        if (generation !== generationRef.current) return null;
        if (!output.audio || output.audio.byteLength === 0) {
          throw new AzureNoAudioError();
        }
        return {
          url: URL.createObjectURL(
            new Blob([output.audio], { type: "audio/mpeg" })
          ),
          boundaries,
          durationSeconds: Math.max(
            azureTicksToSeconds(output.durationTicks ?? 0),
            0
          ),
        };
      } finally {
        try {
          synthesizer?.close();
        } catch {
          // ignore
        }
      }
    },
    []
  );

  const synthesizeAzureSentence = useCallback(
    async (index: number, generation: number): Promise<AzureClip | null> => {
      try {
        return await synthesizeAzureSentenceOnce(index, generation);
      } catch (error) {
        if (!(error instanceof AzureNoAudioError)) throw error;
        // Retry once: an empty response is often a transient service hiccup
        await new Promise((resolve) => setTimeout(resolve, 400));
        if (generation !== generationRef.current) return null;
        return await synthesizeAzureSentenceOnce(index, generation);
      }
    },
    [synthesizeAzureSentenceOnce]
  );

  const speakAzureSentence = useCallback(
    async (index: number, generation: number) => {
      const sentences = sentencesRef.current;
      if (index < 0 || index >= sentences.length) {
        finish();
        return;
      }
      indexRef.current = index;
      setStatus("speaking");
      setHighlight({ sentenceIndex: index, charStart: 0, charEnd: 0 });

      try {
        // Use the clip prefetched while the previous sentence played
        const prefetched = azurePrefetchRef.current;
        azurePrefetchRef.current = null;
        let clip: AzureClip | null = null;
        if (
          prefetched &&
          prefetched.generation === generation &&
          prefetched.index === index
        ) {
          clip = await prefetched.promise;
        }
        if (generation !== generationRef.current) {
          if (clip) URL.revokeObjectURL(clip.url);
          return;
        }
        if (!clip) clip = await synthesizeAzureSentence(index, generation);
        if (generation !== generationRef.current) {
          if (clip) URL.revokeObjectURL(clip.url);
          return;
        }
        if (!clip) {
          finish();
          return;
        }
        noAudioStreakRef.current = 0;

        // Synthesize the next sentence while this one plays so chaining has
        // no audible gap
        const nextIndex = index + 1;
        if (nextIndex < sentencesRef.current.length) {
          const promise = synthesizeAzureSentence(nextIndex, generation).catch(
            () => null
          );
          azurePrefetchRef.current = { generation, index: nextIndex, promise };
        }

        const audio = getAudio();
        if (!audio) {
          URL.revokeObjectURL(clip.url);
          finish();
          return;
        }

        const timeline = buildAzureHighlightTimeline(clip.boundaries);
        let lastStart = 0;
        let lastEnd = 0;
        let frame: number | null = null;

        const session: AzureSession = { cancelWait: null, stopHighlight: null };
        azureSessionRef.current = session;

        const step = () => {
          if (generation !== generationRef.current) return;
          const range = highlightAtTime(timeline, audio.currentTime);
          const charStart = range?.charStart ?? 0;
          const charEnd = range?.charEnd ?? 0;
          if (charStart !== lastStart || charEnd !== lastEnd) {
            lastStart = charStart;
            lastEnd = charEnd;
            setHighlight({ sentenceIndex: index, charStart, charEnd });
          }
          frame = requestAnimationFrame(step);
        };

        audio.src = clip.url;
        frame = requestAnimationFrame(step);
        session.stopHighlight = () => {
          if (frame !== null) cancelAnimationFrame(frame);
          frame = null;
          session.stopHighlight = null;
        };

        await new Promise<void>((resolve, reject) => {
          let settled = false;
          let playbackTimer: ReturnType<typeof setTimeout> | null = null;
          const settle = (error?: Error) => {
            if (settled) return;
            settled = true;
            if (playbackTimer !== null) clearTimeout(playbackTimer);
            playbackTimer = null;
            session.cancelWait = null;
            if (error) reject(error);
            else resolve();
          };

          session.cancelWait = () => settle();
          audio.onended = () => settle();
          audio.onerror = () =>
            settle(new Error("Azure Speech audio playback failed."));
          // Insurance only: audio.onended is reliable for a complete Blob.
          playbackTimer = setTimeout(
            () => settle(),
            Math.max(20000, clip.durationSeconds * 1500 + 5000)
          );
          void audio.play().catch((error: unknown) =>
            settle(
              error instanceof Error
                ? error
                : new Error("Azure Speech audio playback failed.")
            )
          );
        });

        session.stopHighlight?.();
        audio.onended = null;
        audio.onerror = null;
        if (generation !== generationRef.current) {
          URL.revokeObjectURL(clip.url);
          return;
        }
        disposeAzureSession();
        URL.revokeObjectURL(clip.url);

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
        if (error instanceof AzureNoAudioError) {
          noAudioStreakRef.current += 1;
          if (noAudioStreakRef.current < 3) {
            // Likely nothing pronounceable in this sentence: skip it and
            // keep reading the rest with Azure Speech.
            console.warn(
              `[langaroo] Skipping sentence ${index + 1}: no Azure audio returned.`
            );
            const next = indexRef.current + 1;
            if (next < sentencesRef.current.length) {
              setHighlight(null);
              void speakAzureSentence(next, generation);
            } else {
              finish();
            }
            return;
          }
        }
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
    [
      disposeAzureSession,
      finish,
      getAudio,
      speakBrowserSentence,
      synthesizeAzureSentence,
    ]
  );

  /** Start speaking from a sentence index (0 by default) */
  const speak = useCallback(
    (sentences: string[], fromIndex = 0) => {
      generationRef.current += 1;
      const generation = generationRef.current;
      noAudioStreakRef.current = 0;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      clearAzurePrefetch();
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
    [
      clearAzurePrefetch,
      disposeAzureSession,
      finish,
      speakAzureSentence,
      speakBrowserSentence,
    ]
  );

  const azureActive = () =>
    settingsRef.current.backend === "azure" &&
    !azureFailedRef.current &&
    azureSessionRef.current !== null;

  const stop = useCallback(() => {
    generationRef.current += 1;
    noAudioStreakRef.current = 0;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    clearAzurePrefetch();
    disposeAzureSession();
    setStatus("idle");
    setHighlight(null);
    indexRef.current = 0;
  }, [clearAzurePrefetch, disposeAzureSession]);

  const pause = useCallback(() => {
    if (azureActive()) {
      try {
        audioRef.current?.pause();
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
      void audioRef.current?.play().catch(() => {});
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
