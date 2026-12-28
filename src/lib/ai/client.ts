import { SHARED_AI_API_KEYS } from "@/lib/constants";
import type { AIProvider, AISettings } from "@/types";

export interface ChatCompletionMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatCompletionOptions {
  settings: AISettings;
  messages: ChatCompletionMessage[];
  signal?: AbortSignal;
  /** Called for each streamed token */
  onToken?: (token: string) => void;
}

export class AIError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIError";
  }
}

/** True when the endpoint and model look usable */
export function isAIConfigured(settings: AISettings): boolean {
  return Boolean(settings.baseUrl.trim() && settings.model.trim());
}

/**
 * Base URL hostnames that may receive a shared key from the build. Only the
 * Gemini endpoint is shared; OpenRouter and other providers use the user's
 * own key.
 */
const SHARED_KEY_HOSTS: { host: string; provider: AIProvider }[] = [
  { host: "generativelanguage.googleapis.com", provider: "google" },
];

const GOOGLE_AI_HOST = "generativelanguage.googleapis.com";

/**
 * Google models that can be retried with a backup model when they are
 * unavailable: exhausted quota/rate limit, unknown model or temporary outage.
 */
const GOOGLE_FALLBACK_MODELS: Record<string, string> = {
  "gemini-3.5-flash-lite": "gemma-4-31b",
};

/** HTTP statuses where switching to the backup model can succeed */
const FALLBACK_STATUSES = new Set([404, 429, 503]);

function isGoogleAIEndpoint(baseUrl: string): boolean {
  try {
    return new URL(baseUrl.trim()).hostname.toLowerCase() === GOOGLE_AI_HOST;
  } catch {
    return false;
  }
}

/**
 * Backup model to retry with when the configured model is unavailable.
 * Only the default Google model has a backup; the backup model itself,
 * custom model names and other endpoints return null.
 */
export function fallbackModelFor(
  settings: Pick<AISettings, "baseUrl" | "model">
): string | null {
  if (!isGoogleAIEndpoint(settings.baseUrl)) return null;
  return GOOGLE_FALLBACK_MODELS[settings.model.trim()] ?? null;
}

/**
 * The shared key built into the app for this endpoint, if any. The key is
 * looked up by hostname so it is never sent to a custom or local endpoint.
 */
export function sharedApiKeyForEndpoint(
  baseUrl: string,
  sharedKeys: Partial<Record<AIProvider, string>> = SHARED_AI_API_KEYS
): string {
  try {
    const host = new URL(baseUrl.trim()).hostname.toLowerCase();
    const match = SHARED_KEY_HOSTS.find((entry) => entry.host === host);
    return match ? sharedKeys[match.provider]?.trim() ?? "" : "";
  } catch {
    return "";
  }
}

/**
 * The key sent with a request: a key entered in Settings always wins.
 * Otherwise the shared key for that provider's endpoint is used.
 */
export function resolveApiKey(
  settings: Pick<AISettings, "baseUrl" | "apiKey">,
  sharedKeys: Partial<Record<AIProvider, string>> = SHARED_AI_API_KEYS
): string {
  const ownKey = settings.apiKey.trim();
  if (ownKey) return ownKey;
  return sharedApiKeyForEndpoint(settings.baseUrl, sharedKeys);
}

/** True when requests will use the shared key because no personal key is set */
export function isUsingSharedApiKey(
  settings: Pick<AISettings, "baseUrl" | "apiKey">,
  sharedKeys: Partial<Record<AIProvider, string>> = SHARED_AI_API_KEYS
): boolean {
  return (
    !settings.apiKey.trim() &&
    Boolean(sharedApiKeyForEndpoint(settings.baseUrl, sharedKeys))
  );
}

/**
 * Call an OpenAI-compatible /chat/completions endpoint with streaming.
 * Works with OpenAI, OpenRouter, Ollama and llama.cpp.
 */
export async function chatCompletion({
  settings,
  messages,
  signal,
  onToken,
}: ChatCompletionOptions): Promise<string> {
  const baseUrl = settings.baseUrl.trim().replace(/\/+$/, "");
  if (!baseUrl) {
    throw new AIError(
      "No AI endpoint configured. Open Settings and choose a provider."
    );
  }
  if (!settings.model.trim()) {
    throw new AIError("No model configured. Open Settings to set a model.");
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const apiKey = resolveApiKey(settings);
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  if (baseUrl.includes("openrouter.ai")) {
    headers["X-Title"] = "Langaroo";
  }

  const fallbackModel = fallbackModelFor(settings);
  const models = fallbackModel
    ? [settings.model, fallbackModel]
    : [settings.model];

  let response: Response | undefined;
  for (let attempt = 0; attempt < models.length; attempt++) {
    const model = models[attempt];
    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers,
        signal,
        body: JSON.stringify({
          model,
          messages,
          temperature: settings.temperature,
          stream: true,
        }),
      });
    } catch (error) {
      if ((error as Error).name === "AbortError") throw error;
      throw new AIError(
        `Could not reach the AI endpoint at ${baseUrl}. Check the URL, your connection, and CORS settings (for Ollama set OLLAMA_ORIGINS=*).`
      );
    }

    if (response.ok) break;

    const detail = await response.text().catch(() => "");
    const canFallBack =
      attempt < models.length - 1 && FALLBACK_STATUSES.has(response.status);
    if (canFallBack) continue;
    const modelHint =
      response.status === 404
        ? ` The model "${model}" was not found at ${baseUrl} — it may not exist or may not be available on this endpoint. Choose another model in Settings.`
        : "";
    throw new AIError(
      `AI request failed (${response.status} ${response.statusText})${
        attempt > 0 ? ` (backup model ${model})` : ""
      }. ${detail.slice(0, 300)}${modelHint}`
    );
  }

  if (!response) {
    throw new AIError("AI request failed. Please try again.");
  }

  // Fallback for servers that ignore stream:true and return plain JSON
  if (!response.body) {
    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content ?? "";
    onToken?.(content);
    return content;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newline = buffer.indexOf("\n");
    while (newline >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      newline = buffer.indexOf("\n");

      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;

      try {
        const json = JSON.parse(payload) as {
          choices?: { delta?: { content?: string } }[];
        };
        const token = json.choices?.[0]?.delta?.content ?? "";
        if (token) {
          full += token;
          onToken?.(token);
        }
      } catch {
        // Ignore malformed keep-alive chunks
      }
    }
  }

  return full;
}

/** Extract the first JSON array/object from a model response */
export function extractJson<T>(raw: string): T | null {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw;
  const startArray = candidate.indexOf("[");
  const startObject = candidate.indexOf("{");
  let start = -1;
  let close = "";
  if (startArray >= 0 && (startObject < 0 || startArray < startObject)) {
    start = startArray;
    close = "]";
  } else if (startObject >= 0) {
    start = startObject;
    close = "}";
  }
  if (start < 0) return null;
  const end = candidate.lastIndexOf(close);
  if (end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}
