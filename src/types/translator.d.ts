// Minimal ambient declarations for the browser's built-in on-device Translator
// API (see https://developer.mozilla.org/en-US/docs/Web/API/Translator).
// The API is not yet part of TypeScript's DOM lib.

type TranslatorAvailability =
  | "available"
  | "downloadable"
  | "downloading"
  | "unavailable";

interface TranslatorCreateOptions {
  sourceLanguage: string;
  targetLanguage: string;
  /** Called with a CreateMonitor before the model starts downloading */
  monitor?: (monitor: EventTarget) => void;
  signal?: AbortSignal;
}

interface Translator {
  readonly sourceLanguage: string;
  readonly targetLanguage: string;
  readonly inputQuota: number;
  translate(input: string): Promise<string>;
  translateStreaming(input: string): ReadableStream<string>;
  measureInputUsage(input: string): Promise<number>;
  destroy(): void;
}

interface TranslatorConstructor {
  availability(options: {
    sourceLanguage: string;
    targetLanguage: string;
  }): Promise<TranslatorAvailability>;
  create(options: TranslatorCreateOptions): Promise<Translator>;
}

declare const Translator: TranslatorConstructor;
