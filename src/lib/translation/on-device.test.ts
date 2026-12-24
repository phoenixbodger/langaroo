import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getOnDeviceAvailability,
  isOnDeviceTranslatorSupported,
  OnDeviceTranslationError,
  translateOnDevice,
} from "./on-device";

function createTranslator(overrides: Partial<Translator> = {}): Translator {
  return {
    sourceLanguage: "es",
    targetLanguage: "en",
    inputQuota: 1000,
    translate: vi.fn(async (input: string) => `[${input}]`),
    translateStreaming: vi.fn(),
    measureInputUsage: vi.fn(async () => 0),
    destroy: vi.fn(),
    ...overrides,
  } as unknown as Translator;
}

function stubTranslatorApi(options: {
  availability: TranslatorAvailability | (() => Promise<TranslatorAvailability>);
  create?: TranslatorConstructor["create"];
}) {
  const availability = vi.fn(async () =>
    typeof options.availability === "function"
      ? options.availability()
      : options.availability
  );
  const create = vi.fn(options.create ?? (async () => createTranslator()));
  vi.stubGlobal("Translator", { availability, create });
  return { availability, create };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("isOnDeviceTranslatorSupported", () => {
  it("is false when the global Translator is absent", () => {
    expect(isOnDeviceTranslatorSupported()).toBe(false);
  });

  it("is true when the Translator API is present", () => {
    vi.stubGlobal("Translator", { availability: vi.fn(), create: vi.fn() });
    expect(isOnDeviceTranslatorSupported()).toBe(true);
  });
});

describe("getOnDeviceAvailability", () => {
  it("maps the app language codes and queries the browser", async () => {
    const { availability } = stubTranslatorApi({ availability: "available" });
    expect(await getOnDeviceAvailability("es", "en")).toBe("available");
    expect(availability).toHaveBeenCalledWith({
      sourceLanguage: "es",
      targetLanguage: "en",
    });
  });

  it("returns unavailable when the pair is the same or the API fails", async () => {
    stubTranslatorApi({ availability: "available" });
    expect(await getOnDeviceAvailability("es", "es")).toBe("unavailable");

    stubTranslatorApi({
      availability: async () => {
        throw new Error("boom");
      },
    });
    expect(await getOnDeviceAvailability("es", "en")).toBe("unavailable");
  });
});

describe("translateOnDevice", () => {
  it("translates every sentence and destroys the translator", async () => {
    const translate = vi.fn(async (input: string) => `[${input}]`);
    const destroy = vi.fn();
    const translator = createTranslator({ translate, destroy });
    const { create } = stubTranslatorApi({
      availability: "available",
      create: async () => translator,
    });

    const result = await translateOnDevice(["Hola", "Adiós"], {
      source: "es",
      target: "en",
    });

    expect(result).toEqual(["[Hola]", "[Adiós]"]);
    expect(translate).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceLanguage: "es",
        targetLanguage: "en",
      })
    );
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it("returns the input when source and target are the same", async () => {
    const { create } = stubTranslatorApi({ availability: "available" });
    expect(
      await translateOnDevice(["Hola"], { source: "es", target: "es" })
    ).toEqual(["Hola"]);
    expect(create).not.toHaveBeenCalled();
  });

  it("reports when the language pair is unavailable", async () => {
    stubTranslatorApi({ availability: "unavailable" });
    await expect(
      translateOnDevice(["Hola"], { source: "es", target: "en" })
    ).rejects.toMatchObject({
      name: "OnDeviceTranslationError",
      code: "unavailable",
    });
  });

  it("reports download progress through the monitor", async () => {
    const translate = vi.fn(async (input: string) => input);
    const destroy = vi.fn();
    const onProgress = vi.fn();
    stubTranslatorApi({
      availability: "downloadable",
      create: async (options) => {
        options.monitor?.({
          addEventListener: (type: string, listener: EventListener) => {
            if (type !== "downloadprogress") return;
            const event = new Event("downloadprogress");
            Object.defineProperties(event, {
              loaded: { value: 50 },
              total: { value: 100 },
            });
            listener(event);
          },
        } as unknown as EventTarget);
        return createTranslator({ translate, destroy });
      },
    });

    await translateOnDevice(["Hola"], {
      source: "es",
      target: "en",
      onProgress,
    });

    expect(onProgress).toHaveBeenCalledWith(0.5);
  });

  it("maps activation errors to a retry hint", async () => {
    stubTranslatorApi({
      availability: "downloadable",
      create: async () => {
        throw Object.assign(new Error("needs a gesture"), {
          name: "NotAllowedError",
        });
      },
    });

    await expect(
      translateOnDevice(["Hola"], { source: "es", target: "en" })
    ).rejects.toMatchObject({
      code: "not-allowed",
    });
  });

  it("throws unsupported when the API is absent", async () => {
    await expect(
      translateOnDevice(["Hola"], { source: "es", target: "en" })
    ).rejects.toBeInstanceOf(OnDeviceTranslationError);
  });
});
