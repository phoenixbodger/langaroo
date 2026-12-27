import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AZURE_MAX_TEXTS_PER_REQUEST,
  AzureTranslationError,
  azureLanguageCode,
  chunkTextsForAzure,
  isAzureTranslationUnavailable,
  isAzureTranslatorConfigured,
  isGlobalAzureRegion,
  resolveAzureTranslatorConfig,
  translateWithAzure,
} from "./azure";

describe("azureLanguageCode", () => {
  it("maps Chinese by script and passes other codes through", () => {
    expect(azureLanguageCode("zh")).toBe("zh-Hans");
    expect(azureLanguageCode("zh", "simplified")).toBe("zh-Hans");
    expect(azureLanguageCode("zh", "traditional")).toBe("zh-Hant");
    expect(azureLanguageCode("es")).toBe("es");
    expect(azureLanguageCode("en")).toBe("en");
    expect(azureLanguageCode("auto")).toBe("auto");
  });
});

describe("chunkTextsForAzure", () => {
  it("keeps short lists in one request", () => {
    expect(chunkTextsForAzure(["a", "b", "c"])).toEqual([["a", "b", "c"]]);
  });

  it("splits by the element limit", () => {
    const texts = Array.from(
      { length: AZURE_MAX_TEXTS_PER_REQUEST + 2 },
      (_, index) => `s${index}`
    );
    const chunks = chunkTextsForAzure(texts);
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toHaveLength(AZURE_MAX_TEXTS_PER_REQUEST);
    expect(chunks.flat()).toEqual(texts);
  });

  it("splits by total characters", () => {
    const texts = ["x".repeat(15000), "y".repeat(15000)];
    expect(chunkTextsForAzure(texts)).toEqual([[texts[0]], [texts[1]]]);
  });
});

describe("translateWithAzure", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts sentences with the region header and parses translations", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify([
            { translations: [{ text: "Hello" }] },
            { translations: [{ text: "World" }] },
          ]),
          { status: 200 }
        )
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await translateWithAzure(["Hola", "Mundo"], {
      source: "es",
      target: "en",
      config: { key: "secret", region: "eastus" },
    });

    expect(result).toEqual(["Hello", "World"]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      URL,
      RequestInit,
    ];
    expect(String(url)).toContain("api-version=3.0");
    expect(String(url)).toContain("from=es");
    expect(String(url)).toContain("to=en");
    expect(init.method).toBe("POST");
    const headers = init.headers as Record<string, string>;
    expect(headers["Ocp-Apim-Subscription-Key"]).toBe("secret");
    expect(headers["Ocp-Apim-Subscription-Region"]).toBe("eastus");
    expect(JSON.parse(String(init.body))).toEqual([
      { Text: "Hola" },
      { Text: "Mundo" },
    ]);
  });

  it("omits from for auto and maps Chinese targets by script", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify([{ translations: [{ text: "你好" }] }]),
          { status: 200 }
        )
    );
    vi.stubGlobal("fetch", fetchMock);
    await translateWithAzure(["Hello"], {
      source: "auto",
      target: "zh",
      chineseScript: "traditional",
      config: { key: "k", region: "eastus" },
    });
    const [url] = fetchMock.mock.calls[0] as unknown as [URL];
    expect(String(url)).not.toContain("from=");
    expect(String(url)).toContain("to=zh-Hant");
  });

  it("explains rejected keys and regions", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("nope", { status: 401, statusText: "Unauthorized" })
      )
    );
    await expect(
      translateWithAzure(["Hola"], {
        source: "es",
        target: "en",
        config: { key: "bad", region: "eastus" },
      })
    ).rejects.toThrow(/rejected the key or region/);
  });

  it("requires a key but accepts a global resource without a region", async () => {
    await expect(
      translateWithAzure(["Hola"], {
        source: "es",
        target: "en",
        config: { key: "", region: "" },
      })
    ).rejects.toBeInstanceOf(AzureTranslationError);

    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify([{ translations: [{ text: "Hello" }] }]), {
          status: 200,
        })
    );
    vi.stubGlobal("fetch", fetchMock);
    await translateWithAzure(["Hola"], {
      source: "es",
      target: "en",
      config: { key: "k", region: "global" },
    });
    const [, init] = fetchMock.mock.calls[0] as unknown as [
      URL,
      RequestInit,
    ];
    const headers = init.headers as Record<string, string>;
    expect(headers["Ocp-Apim-Subscription-Key"]).toBe("k");
    expect(headers["Ocp-Apim-Subscription-Region"]).toBeUndefined();
  });

  it("omits the region header when no region is set", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify([{ translations: [{ text: "Hello" }] }]), {
          status: 200,
        })
    );
    vi.stubGlobal("fetch", fetchMock);
    await translateWithAzure(["Hola"], {
      source: "es",
      target: "en",
      config: { key: "k", region: "" },
    });
    const [, init] = fetchMock.mock.calls[0] as unknown as [
      URL,
      RequestInit,
    ];
    const headers = init.headers as Record<string, string>;
    expect(headers["Ocp-Apim-Subscription-Region"]).toBeUndefined();
  });

  it("parses the Azure error body and flags unusable responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: {
                code: 401000,
                message:
                  "The request is not authorized because credentials are missing or invalid.",
              },
            }),
            { status: 401, statusText: "Unauthorized" }
          )
      )
    );
    const error = await translateWithAzure(["你好"], {
      source: "zh",
      target: "en",
      config: { key: "k", region: "canadaeast" },
    }).catch((caught) => caught);

    expect(error).toBeInstanceOf(AzureTranslationError);
    expect(error.message).toContain("401000");
    expect(error.message).toContain("credentials are missing or invalid");
    expect(error.status).toBe(401);
    expect(error.code).toBe("401000");
    expect(isAzureTranslationUnavailable(error)).toBe(true);
  });

  it("reports an exhausted free quota separately", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: {
                code: 403001,
                message:
                  "The operation is not allowed because the subscription has exceeded its free quota.",
              },
            }),
            { status: 403, statusText: "Forbidden" }
          )
      )
    );
    const error = await translateWithAzure(["Hola"], {
      source: "es",
      target: "en",
      config: { key: "k", region: "canadaeast" },
    }).catch((caught) => caught);

    expect(error.message).toMatch(/quota exceeded/i);
    expect(error.status).toBe(403);
    expect(isAzureTranslationUnavailable(error)).toBe(true);
  });

  it("reports rate limiting", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: { code: 429001, message: "Too many requests." },
            }),
            { status: 429, statusText: "Too Many Requests" }
          )
      )
    );
    const error = await translateWithAzure(["Hola"], {
      source: "es",
      target: "en",
      config: { key: "k", region: "canadaeast" },
    }).catch((caught) => caught);

    expect(error.message).toMatch(/rate limit/i);
    expect(error.status).toBe(429);
    expect(isAzureTranslationUnavailable(error)).toBe(true);
  });

  it("does not flag generic server errors as unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("boom", { status: 500 }))
    );
    const error = await translateWithAzure(["Hola"], {
      source: "es",
      target: "en",
      config: { key: "k", region: "canadaeast" },
    }).catch((caught) => caught);

    expect(error.message).toMatch(/request failed \(500/);
    expect(error.message).toContain("boom");
    expect(isAzureTranslationUnavailable(error)).toBe(false);
  });

  it("rejects unexpected response shapes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify([]), { status: 200 }))
    );
    await expect(
      translateWithAzure(["Hola"], {
        source: "es",
        target: "en",
        config: { key: "k", region: "eastus" },
      })
    ).rejects.toThrow(/unexpected response/);
  });
});

describe("resolveAzureTranslatorConfig", () => {
  it("prefers Settings values and falls back to the shared defaults", () => {
    expect(
      resolveAzureTranslatorConfig({ key: " own ", region: " canadaeast " })
    ).toEqual({ key: "own", region: "canadaeast" });
    // No shared key or region is configured in tests, so both stay empty
    expect(resolveAzureTranslatorConfig({ key: "", region: "" })).toEqual({
      key: "",
      region: "",
    });
  });

  it("treats the region as optional", () => {
    expect(isAzureTranslatorConfigured({ key: "k", region: "" })).toBe(true);
    expect(isAzureTranslatorConfigured({ key: "", region: "eastus" })).toBe(
      false
    );
  });
});

describe("isGlobalAzureRegion", () => {
  it("accepts empty and global regions only", () => {
    expect(isGlobalAzureRegion("")).toBe(true);
    expect(isGlobalAzureRegion(undefined)).toBe(true);
    expect(isGlobalAzureRegion("global")).toBe(true);
    expect(isGlobalAzureRegion(" Global ")).toBe(true);
    expect(isGlobalAzureRegion("eastus")).toBe(false);
    expect(isGlobalAzureRegion("canadaeast")).toBe(false);
  });
});
