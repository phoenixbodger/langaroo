export type LanguageCode =
  | "zh"
  | "ja"
  | "ko"
  | "ar"
  | "hi"
  | "el"
  | "ru"
  | "uk"
  | "fr"
  | "it"
  | "es"
  | "pt";

export interface LanguageDef {
  code: LanguageCode;
  /** English name, e.g. "Spanish" */
  name: string;
  /** Endonym, e.g. "Español" */
  nativeName: string;
  /** Emoji flag used in compact UI */
  flag: string;
  /** BCP-47 tag used with the Web Speech API */
  ttsLang: string;
  /** Right-to-left script (Arabic) */
  rtl: boolean;
  /** Human-readable name of the phonetic notation used */
  phoneticsLabel: string;
  /** Short sample sentence used for demos and the reader placeholder */
  sampleText: string;
}
