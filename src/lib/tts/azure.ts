import { DEFAULT_AZURE_REGION, SHARED_AZURE_SPEECH } from "@/lib/constants";
import type { AzureServiceConfig } from "@/types";

/** Default Azure neural voice per BCP-47 language tag */
export const AZURE_DEFAULT_VOICES: Record<string, string> = {
  "zh-CN": "zh-CN-XiaoxiaoNeural",
  "ja-JP": "ja-JP-NanamiNeural",
  "ko-KR": "ko-KR-SunHiNeural",
  "ar-SA": "ar-SA-ZariyahNeural",
  "hi-IN": "hi-IN-SwaraNeural",
  "el-GR": "el-GR-AthinaNeural",
  "ru-RU": "ru-RU-SvetlanaNeural",
  "uk-UA": "uk-UA-PolinaNeural",
  "fr-FR": "fr-FR-DeniseNeural",
  "it-IT": "it-IT-ElsaNeural",
  "es-ES": "es-ES-ElviraNeural",
  "pt-BR": "pt-BR-FranciscaNeural",
};

const FALLBACK_VOICE = "en-US-AriaNeural";

export interface AzureVoice {
  ShortName: string;
  DisplayName: string;
  Locale: string;
  Gender?: string;
  VoiceType?: string;
}

/**
 * Resolve the Azure Speech key and region: a value entered in Settings wins,
 * otherwise the shared key built into the app is used.
 */
export function resolveAzureSpeechConfig(
  settings?: AzureServiceConfig
): AzureServiceConfig {
  const key = settings?.key.trim() || SHARED_AZURE_SPEECH.key;
  const region =
    settings?.region.trim() || SHARED_AZURE_SPEECH.region || DEFAULT_AZURE_REGION;
  return { key, region };
}

/** True when a key and region are available (personal or shared) */
export function isAzureSpeechConfigured(
  settings?: AzureServiceConfig
): boolean {
  const { key, region } = resolveAzureSpeechConfig(settings);
  return Boolean(key && region);
}

/** Pick a voice for a language tag; prefers voices fetched from Azure */
export function azureVoiceForLanguage(
  ttsLang: string,
  voices: AzureVoice[] = []
): string {
  const primary = ttsLang.split("-")[0].toLowerCase();
  const exact = voices.find(
    (voice) => voice.Locale.toLowerCase() === ttsLang.toLowerCase()
  );
  if (exact) return exact.ShortName;
  const prefix = voices.find((voice) => {
    const locale = voice.Locale.toLowerCase();
    return locale.startsWith(`${primary}-`) || locale === primary;
  });
  if (prefix) return prefix.ShortName;
  if (AZURE_DEFAULT_VOICES[ttsLang]) return AZURE_DEFAULT_VOICES[ttsLang];
  const defaultEntry = Object.entries(AZURE_DEFAULT_VOICES).find(([tag]) =>
    tag.toLowerCase().startsWith(`${primary}-`)
  );
  return defaultEntry?.[1] ?? FALLBACK_VOICE;
}

const AZURE_VOICE_SHORT_NAME = /^[a-z]{2,3}(-[A-Za-z0-9:]+)+Neural$/;

/** True for an Azure neural voice short name, e.g. "es-ES-ElviraNeural" */
export function isAzureVoiceShortName(name: string): boolean {
  return AZURE_VOICE_SHORT_NAME.test(name.trim());
}

/**
 * Pick the Azure voice for a saved voice id. The saved id is used only when
 * it is an Azure voice — a browser voice name picked while the browser engine
 * was active (e.g. "Google 國語（臺灣）") must never be sent to Azure.
 * Otherwise the default voice for the language is used.
 */
export function resolveAzureVoice(
  voiceId: string | undefined,
  ttsLang: string,
  voices: AzureVoice[] = []
): string {
  const id = voiceId?.trim();
  if (id) {
    if (voices.some((voice) => voice.ShortName === id)) return id;
    if (isAzureVoiceShortName(id)) return id;
  }
  return azureVoiceForLanguage(ttsLang, voices);
}

const XML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => XML_ESCAPES[char] ?? char);
}

/** SSML prosody values as signed percentages */
export function azureRatePercent(rate: number): number {
  return clamp(Math.round((rate - 1) * 100), -50, 100);
}

export function azurePitchPercent(pitch: number): number {
  return clamp(Math.round((pitch - 1) * 50), -50, 50);
}

function signedPercent(value: number): string {
  return `${value >= 0 ? "+" : ""}${value}%`;
}

function escapeXmlWithMap(text: string): { escaped: string; toRaw: number[] } {
  let escaped = "";
  const toRaw: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const replacement = XML_ESCAPES[char] ?? char;
    for (let offset = 0; offset < replacement.length; offset += 1) {
      toRaw.push(index);
    }
    escaped += replacement;
  }
  toRaw.push(text.length);
  return { escaped, toRaw };
}

export interface AzureSpeechRequest {
  text: string;
  /** BCP-47 tag, e.g. "es-ES" */
  lang: string;
  /** Azure voice short name, e.g. "es-ES-ElviraNeural" */
  voice: string;
  /** Speech rate 0.5 – 1.75 */
  rate: number;
  /** Speech pitch 0 – 2 */
  pitch: number;
}

export interface AzureSsml {
  ssml: string;
  /** The XML-escaped sentence inside the SSML */
  escapedText: string;
  /** Index of escapedText within ssml */
  textOffset: number;
  /** Maps a position in escapedText back to the raw sentence */
  toRaw: number[];
  rawText: string;
}

/** Build the SSML payload for one sentence with rate and pitch applied */
export function buildAzureSsml({
  text,
  lang,
  voice,
  rate,
  pitch,
}: AzureSpeechRequest): AzureSsml {
  const { escaped, toRaw } = escapeXmlWithMap(text);
  const prefix =
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis"` +
    ` xml:lang="${escapeXml(lang)}">` +
    `<voice name="${escapeXml(voice)}">` +
    `<prosody rate="${signedPercent(azureRatePercent(rate))}"` +
    ` pitch="${signedPercent(azurePitchPercent(pitch))}">`;
  const suffix = "</prosody></voice></speak>";
  return {
    ssml: `${prefix}${escaped}${suffix}`,
    escapedText: escaped,
    textOffset: prefix.length,
    toRaw,
    rawText: text,
  };
}

export interface AzureWordBoundary {
  textOffset: number;
  wordLength: number;
  text?: string;
}

/**
 * Map an Azure word-boundary event to a range in the raw sentence.
 * Azure reports textOffset relative to the SSML text (or the whole document
 * depending on the SDK); both candidates are tried and the one whose slice
 * matches the spoken word wins.
 */
export function mapAzureWordBoundary(
  info: AzureSsml,
  boundary: AzureWordBoundary
): { charStart: number; charEnd: number } | null {
  const wordLength = Math.max(
    boundary.wordLength || 0,
    boundary.text?.length ?? 0,
    1
  );
  const candidates: number[] = [];
  const relative = boundary.textOffset - info.textOffset;
  if (relative >= 0 && relative < info.escapedText.length) {
    candidates.push(relative);
  }
  if (
    boundary.textOffset >= 0 &&
    boundary.textOffset < info.escapedText.length &&
    !candidates.includes(boundary.textOffset)
  ) {
    candidates.push(boundary.textOffset);
  }
  const expected = boundary.text ?? "";
  let local: number | undefined;
  if (expected) {
    local = candidates.find(
      (candidate) =>
        info.escapedText.slice(candidate, candidate + expected.length) ===
        expected
    );
  }
  if (local === undefined) local = candidates[0];
  if (local === undefined) return null;
  const maxIndex = info.toRaw.length - 1;
  const charStart = info.toRaw[Math.min(local, maxIndex)];
  const charEnd = info.toRaw[Math.min(local + wordLength, maxIndex)];
  if (charEnd <= charStart) return null;
  return { charStart, charEnd };
}

/** Azure audio offsets and durations are reported in ticks (100 nanoseconds) */
export function azureTicksToSeconds(ticks: number): number {
  return ticks / 10_000_000;
}

export interface AzureHighlightEvent {
  /** Word start time in the synthesized audio, in seconds */
  timeSeconds: number;
  /** Start offset of the word inside the sentence */
  charStart: number;
  /** End offset (exclusive) */
  charEnd: number;
}

/**
 * Order word boundary events by their position in the audio. Azure fires the
 * events while the audio is being synthesized, ahead of playback, so the UI
 * needs this timeline to highlight the word at the current playback time.
 */
export function buildAzureHighlightTimeline(
  events: AzureHighlightEvent[]
): AzureHighlightEvent[] {
  return events
    .filter((event) => event.charEnd > event.charStart)
    .map((event) => ({
      timeSeconds: Math.max(0, event.timeSeconds),
      charStart: event.charStart,
      charEnd: event.charEnd,
    }))
    .sort((a, b) => a.timeSeconds - b.timeSeconds);
}

/**
 * Return the word being spoken at `seconds` in the synthesized audio, or null
 * before the first word. A word stays highlighted until the next one starts.
 */
export function highlightAtTime(
  timeline: AzureHighlightEvent[],
  seconds: number
): { charStart: number; charEnd: number } | null {
  if (timeline.length === 0 || !Number.isFinite(seconds)) return null;
  let active: AzureHighlightEvent | null = null;
  for (const entry of timeline) {
    if (entry.timeSeconds <= seconds) active = entry;
    else break;
  }
  if (!active) return null;
  return { charStart: active.charStart, charEnd: active.charEnd };
}

const voiceCache = new Map<string, AzureVoice[]>();

/** Fetch the neural voices for a region (cached per key + region) */
export async function fetchAzureVoices(
  config: AzureServiceConfig,
  signal?: AbortSignal
): Promise<AzureVoice[]> {
  const { key, region } = config;
  if (!key || !region) return [];
  const cacheKey = `${region}:${key}`;
  const cached = voiceCache.get(cacheKey);
  if (cached) return cached;
  const response = await fetch(
    `https://${region}.tts.speech.microsoft.com/cognitiveservices/voices/list`,
    { headers: { "Ocp-Apim-Subscription-Key": key }, signal }
  );
  if (!response.ok) {
    throw new Error(
      `Azure Speech voices request failed (${response.status} ${response.statusText}).`
    );
  }
  const voices = (await response.json()) as AzureVoice[];
  const neural = voices.filter(
    (voice) => !voice.VoiceType || voice.VoiceType === "Neural"
  );
  voiceCache.set(cacheKey, neural);
  return neural;
}

type SpeechSdk = typeof import("microsoft-cognitiveservices-speech-sdk");

let sdkPromise: Promise<SpeechSdk> | null = null;

/**
 * Load the Azure Speech SDK on demand. It is a large dependency (~566 KB
 * minified), so it stays out of the main bundle and is fetched the first time
 * Azure speech is used — the same pattern as pdf.js loading.
 */
export function loadSpeechSdk(): Promise<SpeechSdk> {
  if (!sdkPromise) {
    sdkPromise = import("microsoft-cognitiveservices-speech-sdk");
  }
  return sdkPromise;
}
