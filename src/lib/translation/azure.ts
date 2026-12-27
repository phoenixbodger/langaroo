import { SHARED_AZURE_TRANSLATOR } from "@/lib/constants";
import type { AzureServiceConfig, ChineseScript } from "@/types";

/** Azure Translator v3 text translation endpoint (global host, region in a header) */
export const AZURE_TRANSLATOR_URL =
  "https://api.cognitive.microsofttranslator.com/translate";

/** Azure allows 50,000 characters per request; stay well under it */
export const AZURE_MAX_CHARS_PER_REQUEST = 20000;
/** Also keep the number of array elements per request modest */
export const AZURE_MAX_TEXTS_PER_REQUEST = 40;

export class AzureTranslationError extends Error {
  /** HTTP status of the failed Azure response, when there was one */
  readonly status?: number;
  /** Azure error code from the response body, e.g. "401000" or "403001" */
  readonly code?: string;

  constructor(
    message: string,
    options: { status?: number; code?: string } = {}
  ) {
    super(message);
    this.name = "AzureTranslationError";
    this.status = options.status;
    this.code = options.code;
  }
}

/**
 * Resolve the Azure Translator key and region: a value entered in Settings
 * wins, otherwise the shared values built into the app are used. The region
 * is optional for a global Translator resource (see isGlobalAzureRegion).
 */
export function resolveAzureTranslatorConfig(
  settings?: AzureServiceConfig
): AzureServiceConfig {
  const key = settings?.key.trim() || SHARED_AZURE_TRANSLATOR.key;
  const region = settings?.region.trim() || SHARED_AZURE_TRANSLATOR.region;
  return { key, region };
}

/** True when a key is available (personal or shared); region is optional */
export function isAzureTranslatorConfigured(
  settings?: AzureServiceConfig
): boolean {
  return Boolean(resolveAzureTranslatorConfig(settings).key);
}

/**
 * True for a global Translator resource (or no region set): the
 * Ocp-Apim-Subscription-Region header must be omitted for those. Regional
 * resources require the header to match the resource's own region.
 */
export function isGlobalAzureRegion(region: string | undefined): boolean {
  const value = region?.trim().toLowerCase() ?? "";
  return value === "" || value === "global";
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

interface AzureErrorPayload {
  error?: { code?: number | string; message?: string };
}

function parseAzureErrorDetail(detail: string): {
  code?: string;
  message?: string;
} {
  if (!detail.trim()) return {};
  try {
    const parsed = JSON.parse(detail) as AzureErrorPayload;
    const code = parsed.error?.code;
    const message = parsed.error?.message;
    return {
      code: code === undefined ? undefined : String(code),
      message: typeof message === "string" ? message : undefined,
    };
  } catch {
    return {};
  }
}

function azureTranslationError(
  status: number,
  statusText: string,
  detail: string
): AzureTranslationError {
  const { code, message } = parseAzureErrorDetail(detail);
  const options = { status, code };
  const parts = [code, message?.slice(0, 160)].filter(
    (part): part is string => Boolean(part)
  );
  const raw = detail.trim().slice(0, 200);
  const suffix =
    parts.length > 0 ? ` (${parts.join(": ")})` : raw ? ` ${raw}` : "";

  if (status === 401 || status === 403) {
    const quotaExceeded =
      status === 403 && (code === "403001" || /quota/i.test(message ?? ""));
    if (quotaExceeded) {
      return new AzureTranslationError(
        `Azure Translator free quota exceeded. Try again later or choose another translation engine in Settings.${suffix}`,
        options
      );
    }
    return new AzureTranslationError(
      `Azure Translator rejected the key or region. Check that the key and region match the Translator resource in Settings.${suffix}`,
      options
    );
  }
  if (status === 429) {
    return new AzureTranslationError(
      `Azure Translator rate limit reached. Try again in a moment.${suffix}`,
      options
    );
  }
  if (status === 413) {
    return new AzureTranslationError(
      "The text is too long for Azure Translator.",
      options
    );
  }
  return new AzureTranslationError(
    `Azure Translator request failed (${status} ${statusText}).${suffix}`,
    options
  );
}

/**
 * True when Azure Translator cannot be used right now: rejected credentials,
 * exhausted free quota, or rate limiting. Callers use this to stop sending
 * requests to Azure for the rest of the session.
 */
export function isAzureTranslationUnavailable(error: unknown): boolean {
  return (
    error instanceof AzureTranslationError &&
    (error.status === 401 || error.status === 403 || error.status === 429)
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
  if (!key) {
    throw new AzureTranslationError(
      "Azure Translator is not configured. Add the Azure Translator key in Settings."
    );
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Ocp-Apim-Subscription-Key": key,
  };
  // Global resources do not take a region header; regional ones must match
  // the resource's own region or Azure answers 401.
  if (!isGlobalAzureRegion(region)) {
    headers["Ocp-Apim-Subscription-Region"] = region.trim();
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
        headers,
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
