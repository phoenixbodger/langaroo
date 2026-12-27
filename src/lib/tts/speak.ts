import { DEFAULT_SETTINGS } from "@/lib/constants";
import {
  azureVoiceForLanguage,
  buildAzureSsml,
  loadSpeechSdk,
  resolveAzureSpeechConfig,
} from "@/lib/tts/azure";
import { resolveTTSEngine } from "@/lib/tts/engine";
import { useSettingsStore } from "@/stores/settings-store";
import { useSyncStore } from "@/stores/sync-store";
import type { AzureServiceConfig } from "@/types";

let activeStop: (() => void) | null = null;
let speakGeneration = 0;

function speakWithBrowser(text: string, lang: string, rate: number): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = rate;
  window.speechSynthesis.speak(utterance);
}

async function speakAzureText({
  text,
  lang,
  rate,
  pitch,
  config,
  generation,
}: {
  text: string;
  lang: string;
  rate: number;
  pitch: number;
  config: AzureServiceConfig;
  generation: number;
}): Promise<boolean> {
  try {
    const sdk = await loadSpeechSdk();
    if (generation !== speakGeneration) return false;
    const speechConfig = sdk.SpeechConfig.fromSubscription(
      config.key,
      config.region
    );
    const speaker = new sdk.SpeakerAudioDestination();
    const synthesizer = new sdk.SpeechSynthesizer(
      speechConfig,
      sdk.AudioConfig.fromSpeakerOutput(speaker)
    );
    const ssml = buildAzureSsml({
      text,
      lang,
      voice: azureVoiceForLanguage(lang),
      rate,
      pitch,
    });
    return await new Promise<boolean>((resolve) => {
      let settled = false;
      function stop() {
        finish(false);
      }
      function finish(ok: boolean) {
        if (settled) return;
        settled = true;
        if (activeStop === stop) activeStop = null;
        try {
          synthesizer.close();
        } catch {
          // ignore
        }
        resolve(ok);
      }
      activeStop = stop;
      speaker.onAudioEnd = () => finish(true);
      synthesizer.speakSsmlAsync(
        ssml.ssml,
        (result) => {
          if (result.reason !== sdk.ResultReason.SynthesizingAudioCompleted) {
            finish(false);
          }
        },
        () => finish(false)
      );
    });
  } catch (error) {
    console.warn("[langaroo] Azure speech failed:", error);
    return false;
  }
}

async function speakTextAsync(
  text: string,
  lang: string,
  rate: number
): Promise<void> {
  const generation = ++speakGeneration;
  activeStop?.();
  activeStop = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  const state = useSettingsStore.getState();
  const online = useSyncStore.getState().online;
  const azureConfig = resolveAzureSpeechConfig(
    state.azureSpeech ?? DEFAULT_SETTINGS.azureSpeech
  );
  const browserSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;
  const backend = resolveTTSEngine({
    preference: state.ttsEngine ?? "auto",
    azureReady: Boolean(azureConfig.key && azureConfig.region),
    online,
    browserSupported,
  });

  if (backend === "azure") {
    const played = await speakAzureText({
      text,
      lang,
      rate,
      pitch: state.ttsPitch ?? 1,
      config: azureConfig,
      generation,
    });
    if (generation !== speakGeneration) return;
    if (played) return;
  }

  if (generation !== speakGeneration || !browserSupported) return;
  speakWithBrowser(text, lang, rate);
}

/** Speak a short piece of text once with Azure Speech or the Web Speech API */
export function speakText(text: string, lang: string, rate = 1): void {
  void speakTextAsync(text, lang, rate);
}
