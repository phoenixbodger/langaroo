import type {
  AIProvider,
  AISettings,
  AppSettings,
  AzureServiceConfig,
  ChineseScript,
  LanguageCode,
  LanguageDef,
  TranslationEngine,
  TranslationSourceLanguage,
  TranslationTarget,
  TTSEngine,
} from "@/types";

export const LANGUAGES: LanguageDef[] = [
  {
    code: "zh",
    name: "Chinese",
    nativeName: "中文",
    flag: "🇨🇳",
    ttsLang: "zh-CN",
    rtl: false,
    phoneticsLabel: "Pinyin",
    sampleText: "语言是文化的钥匙，阅读让学习变得轻松。",
  },
  {
    code: "ja",
    name: "Japanese",
    nativeName: "日本語",
    flag: "🇯🇵",
    ttsLang: "ja-JP",
    rtl: false,
    phoneticsLabel: "Furigana",
    sampleText: "言語は文化の鍵であり、読書は学びを楽しくします。",
  },
  {
    code: "ko",
    name: "Korean",
    nativeName: "한국어",
    flag: "🇰🇷",
    ttsLang: "ko-KR",
    rtl: false,
    phoneticsLabel: "Romanization",
    sampleText: "언어는 문화의 열쇠이고, 독서는 배움을 즐겁게 합니다.",
  },
  {
    code: "ar",
    name: "Arabic",
    nativeName: "العربية",
    flag: "🇸🇦",
    ttsLang: "ar-SA",
    rtl: true,
    phoneticsLabel: "Transliteration",
    sampleText: "اللغة مفتاح الثقافة، والقراءة تجعل التعلم ممتعاً.",
  },
  {
    code: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    flag: "🇮🇳",
    ttsLang: "hi-IN",
    rtl: false,
    phoneticsLabel: "IAST",
    sampleText: "भाषा संस्कृति की कुंजी है, और पढ़ना सीखना आसान बनाता है।",
  },
  {
    code: "el",
    name: "Greek",
    nativeName: "Ελληνικά",
    flag: "🇬🇷",
    ttsLang: "el-GR",
    rtl: false,
    phoneticsLabel: "Romanization",
    sampleText:
      "Η γλώσσα είναι το κλειδί του πολιτισμού και η ανάγνωση κάνει τη μάθηση εύκολη.",
  },
  {
    code: "ru",
    name: "Russian",
    nativeName: "Русский",
    flag: "🇷🇺",
    ttsLang: "ru-RU",
    rtl: false,
    phoneticsLabel: "Transliteration",
    sampleText: "Язык — ключ к культуре, а чтение делает учёбу увлекательной.",
  },
  {
    code: "uk",
    name: "Ukrainian",
    nativeName: "Українська",
    flag: "🇺🇦",
    ttsLang: "uk-UA",
    rtl: false,
    phoneticsLabel: "Transliteration",
    sampleText: "Мова — ключ до культури, а читання робить навчання цікавим.",
  },
  {
    code: "fr",
    name: "French",
    nativeName: "Français",
    flag: "🇫🇷",
    ttsLang: "fr-FR",
    rtl: false,
    phoneticsLabel: "IPA",
    sampleText:
      "La langue est la clé de la culture et la lecture rend l'apprentissage agréable.",
  },
  {
    code: "it",
    name: "Italian",
    nativeName: "Italiano",
    flag: "🇮🇹",
    ttsLang: "it-IT",
    rtl: false,
    phoneticsLabel: "IPA",
    sampleText:
      "La lingua è la chiave della cultura e la lettura rende l'apprendimento piacevole.",
  },
  {
    code: "es",
    name: "Spanish",
    nativeName: "Español",
    flag: "🇪🇸",
    ttsLang: "es-ES",
    rtl: false,
    phoneticsLabel: "IPA",
    sampleText:
      "El lenguaje es la llave de la cultura y la lectura hace el aprendizaje ameno.",
  },
  {
    code: "pt",
    name: "Portuguese",
    nativeName: "Português",
    flag: "🇧🇷",
    ttsLang: "pt-BR",
    rtl: false,
    phoneticsLabel: "IPA",
    sampleText:
      "A língua é a chave da cultura e a leitura torna o aprendizado agradável.",
  },
];

export const LANGUAGE_MAP: Record<LanguageCode, LanguageDef> =
  LANGUAGES.reduce(
    (map, lang) => {
      map[lang.code] = lang;
      return map;
    },
    {} as Record<LanguageCode, LanguageDef>
  );

export function getLanguage(code: LanguageCode): LanguageDef {
  return LANGUAGE_MAP[code];
}

export interface AIProviderPreset {
  id: AIProvider;
  label: string;
  baseUrl: string;
  models: string[];
  requiresApiKey: boolean;
  description: string;
}

export const AI_PROVIDERS: AIProviderPreset[] = [
  {
    id: "google",
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    models: ["gemini-3.5-flash-lite", "gemma-4-31b"],
    requiresApiKey: true,
    description:
      "Google AI Studio (Gemini) key via the OpenAI-compatible endpoint. Used for lessons, chat, comprehension and vocabulary generation. gemini-3.5-flash-lite is the default (fastest, free tier); gemma-4-31b is the backup.",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    models: ["openai/gpt-4o-mini", "openai/gpt-4o"],
    requiresApiKey: true,
    description:
      "One API key for many hosted models — bring your own OpenRouter account and key.",
  },
  {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    models: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini"],
    requiresApiKey: true,
    description: "Direct OpenAI API access.",
  },
  {
    id: "ollama",
    label: "Ollama (local)",
    baseUrl: "http://localhost:11434/v1",
    models: ["llama3.1:8b", "qwen2.5:7b", "mistral:7b", "gemma2:9b"],
    requiresApiKey: false,
    description:
      "Run models locally with Ollama. Start it with OLLAMA_ORIGINS=* so the browser can call it.",
  },
  {
    id: "llamacpp",
    label: "llama.cpp (local)",
    baseUrl: "http://localhost:8080/v1",
    models: ["local-model"],
    requiresApiKey: false,
    description: "llama.cpp server exposing the OpenAI-compatible /v1 endpoint.",
  },
  {
    id: "custom",
    label: "Custom endpoint",
    baseUrl: "",
    models: [],
    requiresApiKey: false,
    description: "Any OpenAI-compatible API.",
  },
];

function envValue(value: string | undefined): string {
  return value?.trim() ?? "";
}

/** Default Azure region used with the shared keys when no region is set */
export const DEFAULT_AZURE_REGION = "eastus";

/**
 * Optional shared AI keys baked in at build time (repository secrets for
 * deploys, .env.local for local development). The app is a static export, so
 * these values ship in the public JavaScript bundle: use dedicated, capped
 * keys. They are never stored in localStorage; a request falls back to them
 * only when no personal key is set and the endpoint belongs to that provider.
 * Only the Gemini key is shared — other providers (OpenRouter, OpenAI, local
 * servers, custom) use the user's own key from Settings.
 */
export const SHARED_AI_API_KEYS: Partial<Record<AIProvider, string>> = {
  google: envValue(process.env.NEXT_PUBLIC_GOOGLE_AI_API_KEY),
};

/**
 * Shared Azure keys (NEXT_PUBLIC_AZURE_*_KEY / _REGION). Like the AI keys they
 * end up in the public bundle. Speech and Translator keys are independent.
 * Speech needs a region; the Translator region may stay empty (or "global")
 * for a global Translator resource and is then omitted from requests.
 */
export const SHARED_AZURE_SPEECH: AzureServiceConfig = {
  key: envValue(process.env.NEXT_PUBLIC_AZURE_SPEECH_KEY),
  region:
    envValue(process.env.NEXT_PUBLIC_AZURE_SPEECH_REGION) || DEFAULT_AZURE_REGION,
};

export const SHARED_AZURE_TRANSLATOR: AzureServiceConfig = {
  key: envValue(process.env.NEXT_PUBLIC_AZURE_TRANSLATOR_KEY),
  region: envValue(process.env.NEXT_PUBLIC_AZURE_TRANSLATOR_REGION),
};

export const DEFAULT_AI_SETTINGS: AISettings = {
  provider: "google",
  baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
  apiKey: "",
  model: "gemini-3.5-flash-lite",
  temperature: 0.7,
};

export const DEFAULT_TRANSLATION_SOURCE: TranslationSourceLanguage = "auto";
export const DEFAULT_TRANSLATION_TARGET = "en";

/** Source languages for translation; "auto" follows the article language */
export const TRANSLATION_SOURCES: {
  id: TranslationSourceLanguage;
  label: string;
}[] = [
  { id: DEFAULT_TRANSLATION_SOURCE, label: "Auto (article language)" },
  ...LANGUAGES.map((language) => ({
    id: language.code,
    label: language.name,
  })),
];

/** Languages the reader can translate into (English + every supported language) */
export const TRANSLATION_TARGETS: TranslationTarget[] = [
  { code: DEFAULT_TRANSLATION_TARGET, label: "English" },
  ...LANGUAGES.map((language) => ({
    code: language.code,
    label: language.name,
  })),
];

/** Chinese script choices for the reader, vocabulary and lesson views */
export const CHINESE_SCRIPTS: { id: ChineseScript; label: string }[] = [
  { id: "original", label: "Original" },
  { id: "simplified", label: "Simplified (简体)" },
  { id: "traditional", label: "Traditional (繁體)" },
];

/**
 * BCP-47 tag used to read text aloud in a translation target language. English
 * is not one of the app's target languages, so it maps on its own; every other
 * code uses the matching language definition, falling back to the code itself.
 */
export function translationTargetTtsLang(code: string): string {
  if (code === "en") return "en-US";
  return LANGUAGE_MAP[code as LanguageCode]?.ttsLang ?? code;
}

export const TRANSLATION_ENGINES: { id: TranslationEngine; label: string }[] = [
  { id: "auto", label: "Auto (Azure, then AI, then on-device)" },
  { id: "azure", label: "Azure Translator (cloud)" },
  { id: "ai", label: "AI provider only" },
  { id: "on-device", label: "On-device (Chrome)" },
];

export const TTS_ENGINES: { id: TTSEngine; label: string }[] = [
  { id: "auto", label: "Auto (Azure when configured)" },
  { id: "azure", label: "Azure Speech (cloud)" },
  { id: "browser", label: "Browser voices (offline)" },
];

export const DEFAULT_SETTINGS: AppSettings = {
  activeLanguage: "es",
  ttsRate: 1,
  ttsPitch: 1,
  ttsVoiceByLang: {},
  ttsEngine: "auto",
  azureSpeech: { key: "", region: "" },
  azureTranslator: { key: "", region: "" },
  phoneticsMode: "off",
  showTranslation: false,
  translationSource: DEFAULT_TRANSLATION_SOURCE,
  translationTarget: DEFAULT_TRANSLATION_TARGET,
  translationEngine: "auto",
  chineseScript: "original",
  ai: DEFAULT_AI_SETTINGS,
};

export const REFERENCE_CATEGORIES = [
  { id: "grammar", label: "Grammar" },
  { id: "vocabulary", label: "Vocabulary" },
  { id: "pronunciation", label: "Pronunciation" },
  { id: "idioms", label: "Idioms" },
  { id: "culture", label: "Culture" },
  { id: "other", label: "Other" },
] as const;

export const CHAT_SCENARIOS = [
  {
    id: "free-talk",
    label: "Free conversation",
    prompt: "Have a natural conversation with me in the target language.",
  },
  {
    id: "ordering-food",
    label: "At a restaurant",
    prompt:
      "Role-play ordering food at a restaurant. You are the waiter; I am the customer.",
  },
  {
    id: "asking-directions",
    label: "Asking for directions",
    prompt:
      "Role-play asking for and giving directions in a city. You are a helpful local.",
  },
  {
    id: "grammar-questions",
    label: "Ask grammar questions",
    prompt:
      "Answer my questions about grammar clearly, with examples and English explanations.",
  },
  {
    id: "daily-life",
    label: "Daily life & routines",
    prompt:
      "Chat with me about daily routines, hobbies, and plans for the week.",
  },
] as const;

/** Synthetic article id used by the reader to preview a language sample */
export const SAMPLE_ARTICLE_ID = "sample";

export const APP_NAME = "Langaroo";
export const APP_DESCRIPTION =
  "Learn languages by reading: add articles, read with phonetics and text-to-speech, build vocabulary lists, and practice with AI lessons.";
