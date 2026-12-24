import type { ConverterFunction } from "opencc-js";
import type { ChineseScript, LanguageCode } from "@/types";

/**
 * Lazy Simplified/Traditional Chinese conversion backed by opencc-js.
 *
 * The OpenCC dictionaries are large (≈1.1 MB for Simplified→Traditional,
 * ≈110 KB for Traditional→Simplified), so they are loaded with a dynamic
 * import only when a Chinese text is actually converted. Callers convert
 * synchronously via `convertChineseScript`; until `loadChineseConverter`
 * resolves, text is returned unchanged so the UI never breaks.
 */
const converters: Partial<Record<ChineseScript, ConverterFunction>> = {};
const pending: Partial<Record<ChineseScript, Promise<void>>> = {};

export function isChineseScriptActive(
  language: LanguageCode,
  script: ChineseScript
): boolean {
  return language === "zh" && script !== "original";
}

export function isConverterLoaded(script: ChineseScript): boolean {
  return script === "original" || converters[script] !== undefined;
}

/** Load (and cache) the converter for a script. Never throws. */
export function loadChineseConverter(
  script: ChineseScript
): Promise<void> {
  if (script === "original" || converters[script]) return Promise.resolve();
  const existing = pending[script];
  if (existing) return existing;

  const promise = (async () => {
    try {
      if (script === "traditional") {
        // cn → tw: Taiwan-standard Traditional Chinese
        const { Converter } = await import("opencc-js/cn2t");
        converters.traditional = Converter({ from: "cn", to: "tw" });
      } else {
        const { Converter } = await import("opencc-js/t2cn");
        converters.simplified = Converter({ from: "t", to: "cn" });
      }
    } catch (error) {
      console.warn("[langaroo] Could not load the Chinese converter", error);
    }
  })();

  pending[script] = promise;
  return promise;
}

/**
 * Convert text to the requested script. Returns the text unchanged when the
 * script is "original" or the converter has not been loaded yet.
 */
export function convertChineseScript(
  text: string,
  script: ChineseScript
): string {
  if (script === "original" || !text) return text;
  const converter = converters[script];
  if (!converter) return text;
  try {
    return converter(text);
  } catch (error) {
    console.warn("[langaroo] Chinese script conversion failed", error);
    return text;
  }
}
