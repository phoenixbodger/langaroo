import type { LanguageCode } from "@/types";

/**
 * Guess the language of extracted text from its script. Only returns a
 * language when the script makes it obvious (CJK, Korean, Arabic, Devanagari,
 * Greek); Latin and Cyrillic text returns null so the caller can use its
 * default language instead of guessing wrong.
 */
export function guessLanguage(text: string): LanguageCode | null {
  const sample = text.slice(0, 4000);
  const count = (pattern: RegExp) => (sample.match(pattern) ?? []).length;
  const letters = count(/\p{L}/gu);
  if (letters === 0) return null;

  const kana = count(/[\u3040-\u30ff]/g);
  const han = count(/[\u3400-\u4dbf\u4e00-\u9fff]/g);
  if (kana > 0 && (kana + han) / letters > 0.3) return "ja";
  if (count(/[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/g) / letters > 0.3) {
    return "ko";
  }
  if (count(/[\u0600-\u06ff\u0750-\u077f]/g) / letters > 0.3) return "ar";
  if (count(/[\u0900-\u097f]/g) / letters > 0.3) return "hi";
  if (count(/[\u0370-\u03ff]/g) / letters > 0.3) return "el";
  if (han / letters > 0.3) return "zh";
  return null;
}
