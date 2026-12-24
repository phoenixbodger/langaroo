import type { LanguageCode } from "@/types";

/** BCP 47 tags used by the browser's built-in Translator API */
const LANGUAGE_TAGS: Record<LanguageCode, string> = {
  zh: "zh",
  ja: "ja",
  ko: "ko",
  ar: "ar",
  hi: "hi",
  el: "el",
  ru: "ru",
  uk: "uk",
  fr: "fr",
  it: "it",
  es: "es",
  pt: "pt",
};

export type OnDeviceErrorCode =
  | "unsupported"
  | "not-allowed"
  | "network"
  | "unavailable"
  | "unexpected";

/** An on-device translation failure with a user-readable message */
export class OnDeviceTranslationError extends Error {
  readonly code: OnDeviceErrorCode;

  constructor(code: OnDeviceErrorCode, message: string) {
    super(message);
    this.name = "OnDeviceTranslationError";
    this.code = code;
  }
}

function sourceTag(source: LanguageCode): string {
  return LANGUAGE_TAGS[source];
}

function targetTag(target: string): string {
  if (target === "en") return "en";
  return LANGUAGE_TAGS[target as LanguageCode] ?? target;
}

/** Feature-detect the browser's on-device Translator API */
export function isOnDeviceTranslatorSupported(): boolean {
  return (
    typeof Translator !== "undefined" &&
    typeof Translator.availability === "function" &&
    typeof Translator.create === "function"
  );
}

/**
 * Check whether a language pair can be translated on-device. Returns
 * "unavailable" when the browser has no Translator API or the call fails.
 */
export async function getOnDeviceAvailability(
  source: LanguageCode,
  target: string
): Promise<TranslatorAvailability> {
  if (!isOnDeviceTranslatorSupported()) return "unavailable";
  const sourceLanguage = sourceTag(source);
  const targetLanguage = targetTag(target);
  if (sourceLanguage === targetLanguage) return "unavailable";
  try {
    return await Translator.availability({ sourceLanguage, targetLanguage });
  } catch {
    return "unavailable";
  }
}

export interface TranslateOnDeviceOptions {
  source: LanguageCode;
  /** Target language code, e.g. "en" */
  target: string;
  signal?: AbortSignal;
  /** Called with a 0..1 fraction while the model is downloaded */
  onProgress?: (progress: number) => void;
}

function mapOnDeviceError(error: unknown): OnDeviceTranslationError {
  if (error instanceof OnDeviceTranslationError) return error;
  const record = error as { name?: unknown; message?: unknown } | null;
  const name = typeof record?.name === "string" ? record.name : "";
  if (name === "NotAllowedError") {
    return new OnDeviceTranslationError(
      "not-allowed",
      "Tap Translate again to start on-device translation."
    );
  }
  if (name === "NetworkError") {
    return new OnDeviceTranslationError(
      "network",
      "The offline translation model needs to be downloaded once. Connect to the internet and try again."
    );
  }
  if (name === "NotSupportedError") {
    return new OnDeviceTranslationError(
      "unsupported",
      "This browser cannot translate this language pair on-device."
    );
  }
  if (name === "QuotaExceededError") {
    return new OnDeviceTranslationError(
      "unavailable",
      "The text is too long for on-device translation."
    );
  }
  return new OnDeviceTranslationError(
    "unexpected",
    typeof record?.message === "string"
      ? record.message
      : "On-device translation failed."
  );
}

/**
 * Translate sentences with the browser's built-in on-device Translator.
 * Models are downloaded on first use (requires a user gesture and an internet
 * connection) and are then available offline.
 */
export async function translateOnDevice(
  sentences: string[],
  { source, target, signal, onProgress }: TranslateOnDeviceOptions
): Promise<string[]> {
  if (sentences.length === 0) return [];

  const sourceLanguage = sourceTag(source);
  const targetLanguage = targetTag(target);
  if (sourceLanguage === targetLanguage) return sentences;

  if (!isOnDeviceTranslatorSupported()) {
    throw new OnDeviceTranslationError(
      "unsupported",
      "On-device translation is not supported in this browser."
    );
  }

  let availability: TranslatorAvailability;
  try {
    availability = await Translator.availability({
      sourceLanguage,
      targetLanguage,
    });
  } catch (error) {
    throw mapOnDeviceError(error);
  }
  if (availability === "unavailable") {
    throw new OnDeviceTranslationError(
      "unavailable",
      "On-device translation is not available for this language pair in this browser."
    );
  }
  if (
    availability === "downloadable" &&
    typeof navigator !== "undefined" &&
    navigator.onLine === false
  ) {
    throw new OnDeviceTranslationError(
      "network",
      "The offline translation model needs to be downloaded once. Connect to the internet and try again."
    );
  }

  let translator: Translator;
  try {
    translator = await Translator.create({
      sourceLanguage,
      targetLanguage,
      signal,
      monitor(monitor) {
        monitor.addEventListener("downloadprogress", (event) => {
          const progress = event as ProgressEvent;
          const fraction =
            progress.total > 0
              ? progress.loaded / progress.total
              : progress.loaded;
          onProgress?.(Math.max(0, Math.min(1, fraction)));
        });
      },
    });
  } catch (error) {
    if ((error as Error | undefined)?.name === "AbortError") throw error;
    throw mapOnDeviceError(error);
  }

  try {
    const translations: string[] = [];
    for (const sentence of sentences) {
      if (signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }
      translations.push((await translator.translate(sentence)).trim());
    }
    return translations;
  } catch (error) {
    if ((error as Error | undefined)?.name === "AbortError") throw error;
    throw mapOnDeviceError(error);
  } finally {
    translator.destroy();
  }
}
