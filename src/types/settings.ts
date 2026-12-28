import type { LanguageCode } from "./language";
import type {
  TranslationEngine,
  TranslationSourceLanguage,
} from "./translation";

export type PhoneticsMode = "off" | "inline" | "ruby";

/**
 * Which Chinese script to display Chinese text in (articles, vocabulary and
 * lessons). "original" leaves the text exactly as written.
 */
export type ChineseScript = "original" | "simplified" | "traditional";

export type AIProvider =
  | "google"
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

/** Which speech synthesis backend the reader and vocabulary should use */
export type TTSEngine = "auto" | "browser" | "azure";

/** Key + region for an Azure AI service (Speech or Translator) */
export interface AzureServiceConfig {
  key: string;
  region: string;
}

export interface AppSettings {
  activeLanguage: LanguageCode;
  /** Speech rate, 0.5 – 2.0 */
  ttsRate: number;
  /** Speech pitch, 0 – 2 */
  ttsPitch: number;
  /** Preferred voice URI per language code */
  ttsVoiceByLang: Partial<Record<LanguageCode, string>>;
  /** Speech engine: browser voices, Azure Speech, or automatic */
  ttsEngine: TTSEngine;
  /** Azure Speech key and region (empty falls back to the shared key) */
  azureSpeech: AzureServiceConfig;
  /** Azure Translator key and region (empty falls back to the shared key) */
  azureTranslator: AzureServiceConfig;
  phoneticsMode: PhoneticsMode;
  /** Show sentence translations in the reader */
  showTranslation: boolean;
  /** Source language for reader translations; "auto" uses the article language */
  translationSource: TranslationSourceLanguage;
  /** Target language code for AI translations, e.g. "en" */
  translationTarget: string;
  /** AI provider, browser on-device translator, or automatic choice */
  translationEngine: TranslationEngine;
  /** Script used when displaying Chinese (reader, vocabulary and lessons) */
  chineseScript: ChineseScript;
  ai: AISettings;
}
