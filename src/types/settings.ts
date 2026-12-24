import type { LanguageCode } from "./language";
import type {
  TranslationEngine,
  TranslationSourceLanguage,
} from "./translation";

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
  /** Show sentence translations in the reader */
  showTranslation: boolean;
  /** Source language for reader translations; "auto" uses the article language */
  translationSource: TranslationSourceLanguage;
  /** Target language code for AI translations, e.g. "en" */
  translationTarget: string;
  /** AI provider, browser on-device translator, or automatic choice */
  translationEngine: TranslationEngine;
  ai: AISettings;
}
