import { DEFAULT_AZURE_REGION, SHARED_AZURE_TRANSLATOR } from "@/lib/constants";
import type { AzureServiceConfig, ChineseScript } from "@/types";

/** Azure Translator v3 text translation endpoint (global host, region in a header) */
export const AZURE_TRANSLATOR_URL =
  "https://api.cognitive.microsofttranslator.com/translate";

/** Azure allows 50,000 characters per request; stay well under it */
export const AZURE_MAX_CHARS_PER_REQUEST = 20000;
/** Also keep the number of array elements per request modest */
export const AZURE_MAX_TEXTS_PER_REQUEST = 40;

export class AzureTranslationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AzureTranslationError";
  }
}

/**
 * Resolve the Azure Translator key and region: a value entered in Settings
 * wins, otherwise the shared key built into the app is used.
 */
export function resolveAzureTranslatorConfig(
  settings?: AzureServiceConfig
): AzureServiceConfig {
  const key = settings?.key.trim() || SHARED_AZURE_TRANSLATOR.key;
  const region =
    settings?.region.trim() ||
    SHARED_AZURE_TRANSLATOR.region ||
    DEFAULT_AZURE_REGION;
  return { key, region };
}

/** True when a key and region are available (personal or shared) */
export function isAzureTranslatorConfigured(
  settings?: AzureServiceConfig
): boolean {
  const { key, region } = resolveAzureTranslatorConfig(settings);
  return Boolean(key && region);
}

/**
 * Map an app language code to a Translator language code. All supported
 * languages use the same code in Azure except Chinese, which distinguishes
 * Simplified (zh-Hans) and Traditional (zh-Hant).
 */
export function azureLanguageCode(
  code: string,
  chineseScript: ChineseScript = "original"
): string {
  if (code === "zh") {
    return chineseScript === "traditional" ? "zh-Hant" : "zh-Hans";
  }
  return code;
}

/** Split sentences into request-sized chunks under Azure's limits */
export function chunkTextsForAzure(texts: string[]): string[][] {
  const chunks: string[][] = [];
  let current: string[] = [];
  let chars = 0;
  for (const text of texts) {
    const size = text.length;
    if (
      current.length > 0 &&
      (current.length >= AZURE_MAX_TEXTS_PER_REQUEST ||
        chars + size > AZURE_MAX_CHARS_PER_REQUEST)
    ) {
      chunks.push(current);
      current = [];
      chars = 0;
    }
    current.push(text);
    chars += size;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

function azureTranslationError(
  status: number,
  statusText: string,
  detail: string
): AzureTranslationError {
  if (status === 401 || status === 403) {
    return new AzureTranslationError(
      "Azure Translator rejected the key or region. Check the Azure Translator key and region in Settings."
    );
  }
  if (status === 429) {
    return new AzureTranslationError(
      "Azure Translator rate limit reached. Try again in a moment."
    );
  }
  if (status === 413) {
    return new AzureTranslationError(
      "The text is too long for Azure Translator."
    );
  }
  const suffix = detail ? ` ${detail.slice(0, 200)}` : "";
  return new AzureTranslationError(
    `Azure Translator request failed (${status} ${statusText}).${suffix}`
  );
}

export interface AzureTranslateOptions {
  /** Source language code, or "auto" to let Azure detect it */
  source: string;
  /** Target language code, e.g. "en" */
  target: string;
  /** Used to pick zh-Hans / zh-Hant for Chinese */
  chineseScript?: ChineseScript;
  /** Resolved key + region (see resolveAzureTranslatorConfig) */
  config: AzureServiceConfig;
  signal?: AbortSignal;
}

/**
 * Translate sentences with Azure Translator. Returns one translation per
 * input text, in the same order, chunked to stay under Azure's limits.
 */
export async function translateWithAzure(
  texts: string[],
  options: AzureTranslateOptions
): Promise<string[]> {
  if (texts.length === 0) return [];
  const { key, region } = options.config;
  if (!key || !region) {
    throw new AzureTranslationError(
      "Azure Translator is not configured. Add the Azure Translator key and region in Settings."
    );
  }

  const url = new URL(AZURE_TRANSLATOR_URL);
  url.searchParams.set("api-version", "3.0");
  url.searchParams.set(
    "to",
    azureLanguageCode(options.target, options.chineseScript)
  );
  if (options.source && options.source !== "auto") {
    url.searchParams.set(
      "from",
      azureLanguageCode(options.source, options.chineseScript)
    );
  }

  const translated: string[] = [];
  for (const chunk of chunkTextsForAzure(texts)) {
    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Ocp-Apim-Subscription-Key": key,
          "Ocp-Apim-Subscription-Region": region,
        },
        body: JSON.stringify(chunk.map((Text) => ({ Text }))),
        signal: options.signal,
      });
    } catch (error) {
      if ((error as Error).name === "AbortError") throw error;
      throw new AzureTranslationError(
        "Could not reach Azure Translator. Check your connection."
      );
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw azureTranslationError(response.status, response.statusText, detail);
    }
    const data = (await response.json().catch(() => null)) as
      | { translations?: { text?: string }[] }[]
      | null;
    if (!Array.isArray(data) || data.length !== chunk.length) {
      throw new AzureTranslationError(
        "Azure Translator returned an unexpected response."
      );
    }
    for (const item of data) {
      const text = item.translations?.[0]?.text;
      if (typeof text !== "string") {
        throw new AzureTranslationError(
          "Azure Translator returned an unexpected response."
        );
      }
      translated.push(text);
    }
  }
  return translated;
}
