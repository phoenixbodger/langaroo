import type { LanguageCode } from "./language";

export type PhoneticsMode = "off" | "inline" | "ruby";

export type AIProvider =
  | "openai"
  | "openrouter"
  | "ollama"
  | "llamacpp"
  | "custom";

export interface AISettings {
  provider: AIProvider;
  /** OpenAI-compatible base URL, e.g. https://openrouter.ai/api/v1 */
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
}

export interface AppSettings {
  activeLanguage: LanguageCode;
  /** Speech rate, 0.5 – 2.0 */
  ttsRate: number;
  /** Speech pitch, 0 – 2 */
  ttsPitch: number;
  /** Preferred voice URI per language code */
  ttsVoiceByLang: Partial<Record<LanguageCode, string>>;
  phoneticsMode: PhoneticsMode;
  ai: AISettings;
}
