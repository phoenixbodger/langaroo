import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AIError,
  chatCompletion,
  fallbackModelFor,
  isUsingSharedApiKey,
  resolveApiKey,
  sharedApiKeyForEndpoint,
} from "./client";

const OPENROUTER = "https://openrouter.ai/api/v1";
const GEMINI = "https://generativelanguage.googleapis.com/v1beta/openai";
const SHARED_KEYS = { google: "AIza-shared" };
const GOOGLE_SETTINGS = {
  provider: "google" as const,
  baseUrl: GEMINI,
  apiKey: "AIza-user",
  model: "gemini-3.5-flash-lite",
  temperature: 0.7,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("sharedApiKeyForEndpoint", () => {
  it("returns the shared key for the Gemini host only", () => {
    expect(sharedApiKeyForEndpoint(GEMINI, SHARED_KEYS)).toBe("AIza-shared");
    expect(sharedApiKeyForEndpoint(OPENROUTER, SHARED_KEYS)).toBe("");
    expect(
      sharedApiKeyForEndpoint("https://api.openai.com/v1", SHARED_KEYS)
    ).toBe("");
    expect(
      sharedApiKeyForEndpoint(
        "https://generativelanguage.googleapis.com.example.com/v1",
        SHARED_KEYS
      )
    ).toBe("");
    expect(
      sharedApiKeyForEndpoint("http://localhost:11434/v1", SHARED_KEYS)
    ).toBe("");
    expect(sharedApiKeyForEndpoint("not a url", SHARED_KEYS)).toBe("");
  });
});

describe("resolveApiKey", () => {
  it("prefers the key entered in Settings", () => {
    expect(
      resolveApiKey(
        { baseUrl: OPENROUTER, apiKey: "  sk-or-user  " },
        SHARED_KEYS
      )
    ).toBe("sk-or-user");
    expect(
      resolveApiKey({ baseUrl: GEMINI, apiKey: "AIza-user" }, SHARED_KEYS)
    ).toBe("AIza-user");
  });

  it("falls back to the shared key only for the Gemini host", () => {
    expect(resolveApiKey({ baseUrl: GEMINI, apiKey: "" }, SHARED_KEYS)).toBe(
      "AIza-shared"
    );
    expect(resolveApiKey({ baseUrl: GEMINI, apiKey: "  " }, SHARED_KEYS)).toBe(
      "AIza-shared"
    );
    // OpenRouter is bring-your-own-key: no shared fallback
    expect(
      resolveApiKey({ baseUrl: OPENROUTER, apiKey: "" }, SHARED_KEYS)
    ).toBe("");
  });

  it("never sends a shared key to other endpoints", () => {
    expect(
      resolveApiKey(
        { baseUrl: "https://api.openai.com/v1", apiKey: "" },
        SHARED_KEYS
      )
    ).toBe("");
    expect(
      resolveApiKey(
        { baseUrl: "http://localhost:11434/v1", apiKey: "" },
        SHARED_KEYS
      )
    ).toBe("");
    expect(
      resolveApiKey(
        { baseUrl: "https://my-proxy.example/v1", apiKey: "" },
        SHARED_KEYS
      )
    ).toBe("");
  });

  it("returns an empty key when no shared key is configured", () => {
    expect(resolveApiKey({ baseUrl: GEMINI, apiKey: "" }, {})).toBe("");
  });
});

describe("isUsingSharedApiKey", () => {
  it("is true only when no personal key is set and a shared key applies", () => {
    expect(
      isUsingSharedApiKey({ baseUrl: GEMINI, apiKey: "" }, SHARED_KEYS)
    ).toBe(true);
    expect(
      isUsingSharedApiKey({ baseUrl: GEMINI, apiKey: "AIza-user" }, SHARED_KEYS)
    ).toBe(false);
    expect(
      isUsingSharedApiKey({ baseUrl: OPENROUTER, apiKey: "" }, SHARED_KEYS)
    ).toBe(false);
    expect(
      isUsingSharedApiKey(
        { baseUrl: "https://api.openai.com/v1", apiKey: "" },
        SHARED_KEYS
      )
    ).toBe(false);
  });
});

describe("fallbackModelFor", () => {
  it("maps the default Google model to its backup", () => {
    expect(
      fallbackModelFor({ baseUrl: GEMINI, model: "gemini-3.5-flash-lite" })
    ).toBe("gemma-4-31b");
  });

  it("has no fallback for the backup itself, custom models or other endpoints", () => {
    expect(
      fallbackModelFor({ baseUrl: GEMINI, model: "gemma-4-31b" })
    ).toBeNull();
    expect(
      fallbackModelFor({ baseUrl: GEMINI, model: "my-custom-model" })
    ).toBeNull();
    expect(
      fallbackModelFor({ baseUrl: GEMINI, model: "gemini-helium" })
    ).toBeNull();
    expect(
      fallbackModelFor({ baseUrl: OPENROUTER, model: "gemini-3.5-flash-lite" })
    ).toBeNull();
    expect(
      fallbackModelFor({
        baseUrl: "http://localhost:11434/v1",
        model: "gemini-3.5-flash-lite",
      })
    ).toBeNull();
  });
});

function okJsonResponse(content: string): Response {
  return {
    ok: true,
    status: 200,
    statusText: "OK",
    body: null,
    json: async () => ({ choices: [{ message: { content } }] }),
  } as unknown as Response;
}

function errorResponse(
  status: number,
  statusText: string,
  body: string
): Response {
  return {
    ok: false,
    status,
    statusText,
    body: null,
    text: async () => body,
  } as unknown as Response;
}

function requestModel(fetchMock: ReturnType<typeof vi.fn>, call: number): string {
  const init = fetchMock.mock.calls[call][1] as unknown as RequestInit;
  return (JSON.parse(String(init.body)) as { model: string }).model;
}

describe("chatCompletion model fallback", () => {
  it("retries once with the backup model when the default is unavailable", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        errorResponse(
          429,
          "Too Many Requests",
          '{"error":{"message":"You exceeded your current quota"}}'
        )
      )
      .mockResolvedValueOnce(okJsonResponse("backup answer"));
    vi.stubGlobal("fetch", fetchMock);

    const result = await chatCompletion({
      settings: GOOGLE_SETTINGS,
      messages: [{ role: "user", content: "hi" }],
    });

    expect(result).toBe("backup answer");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(requestModel(fetchMock, 0)).toBe("gemini-3.5-flash-lite");
    expect(requestModel(fetchMock, 1)).toBe("gemma-4-31b");
  });

  it("retries on 404 and names the missing model and Settings in the final error", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        errorResponse(404, "Not Found", '{"error":{"message":"model not found"}}')
      )
      .mockResolvedValueOnce(
        errorResponse(404, "Not Found", '{"error":{"message":"model not found"}}')
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      chatCompletion({
        settings: GOOGLE_SETTINGS,
        messages: [{ role: "user", content: "hi" }],
      })
    ).rejects.toThrow(/Choose another model in Settings/);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(requestModel(fetchMock, 0)).toBe("gemini-3.5-flash-lite");
    expect(requestModel(fetchMock, 1)).toBe("gemma-4-31b");
  });

  it("does not fall back when the user selected the backup model explicitly", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        errorResponse(429, "Too Many Requests", "quota exceeded")
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      chatCompletion({
        settings: { ...GOOGLE_SETTINGS, model: "gemma-4-31b" },
        messages: [{ role: "user", content: "hi" }],
      })
    ).rejects.toBeInstanceOf(AIError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not fall back on auth errors or network failures", async () => {
    const authMock = vi
      .fn()
      .mockResolvedValue(errorResponse(401, "Unauthorized", "bad key"));
    vi.stubGlobal("fetch", authMock);

    await expect(
      chatCompletion({
        settings: GOOGLE_SETTINGS,
        messages: [{ role: "user", content: "hi" }],
      })
    ).rejects.toThrow(/401/);
    expect(authMock).toHaveBeenCalledTimes(1);

    const networkMock = vi
      .fn()
      .mockRejectedValue(new TypeError("Failed to fetch"));
    vi.stubGlobal("fetch", networkMock);

    await expect(
      chatCompletion({
        settings: GOOGLE_SETTINGS,
        messages: [{ role: "user", content: "hi" }],
      })
    ).rejects.toThrow(/Could not reach/);
    expect(networkMock).toHaveBeenCalledTimes(1);
  });

  it("mentions the backup model when the fallback also fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        errorResponse(503, "Service Unavailable", "model overloaded")
      )
      .mockResolvedValueOnce(
        errorResponse(429, "Too Many Requests", "quota exceeded")
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      chatCompletion({
        settings: GOOGLE_SETTINGS,
        messages: [{ role: "user", content: "hi" }],
      })
    ).rejects.toThrow(/backup model gemma-4-31b/);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(requestModel(fetchMock, 1)).toBe("gemma-4-31b");
  });
});
