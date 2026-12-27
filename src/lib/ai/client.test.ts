import { describe, expect, it } from "vitest";
import {
  isUsingSharedApiKey,
  resolveApiKey,
  sharedApiKeyForEndpoint,
} from "./client";

const OPENROUTER = "https://openrouter.ai/api/v1";
const GEMINI = "https://generativelanguage.googleapis.com/v1beta/openai";
const SHARED_KEYS = { google: "AIza-shared" };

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
