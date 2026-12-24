import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  DEFAULT_TRANSLATION_SOURCE,
  DEFAULT_TRANSLATION_TARGET,
} from "@/lib/constants";
import { isLocalAIBaseUrl, resolveTranslationEngines } from "./engine";

describe("translation defaults", () => {
  it("defaults the source to the article language and the target to English", () => {
    expect(DEFAULT_TRANSLATION_SOURCE).toBe("auto");
    expect(DEFAULT_TRANSLATION_TARGET).toBe("en");
    expect(DEFAULT_SETTINGS.translationSource).toBe("auto");
    expect(DEFAULT_SETTINGS.translationTarget).toBe("en");
  });
});

describe("isLocalAIBaseUrl", () => {
  it("recognizes localhost and private-network endpoints", () => {
    expect(isLocalAIBaseUrl("http://localhost:11434/v1")).toBe(true);
    expect(isLocalAIBaseUrl("http://127.0.0.1:8080/v1")).toBe(true);
    expect(isLocalAIBaseUrl("http://192.168.1.10:11434/v1")).toBe(true);
    expect(isLocalAIBaseUrl("http://my-desktop.local:11434/v1")).toBe(true);
  });

  it("treats remote URLs and invalid input as non-local", () => {
    expect(isLocalAIBaseUrl("https://openrouter.ai/api/v1")).toBe(false);
    expect(isLocalAIBaseUrl("https://api.openai.com/v1")).toBe(false);
    expect(isLocalAIBaseUrl("not a url")).toBe(false);
  });
});

describe("resolveTranslationEngines", () => {
  it("uses AI first when online and configured", () => {
    expect(
      resolveTranslationEngines({
        preference: "auto",
        aiReady: true,
        online: true,
        localAI: false,
        onDeviceSupported: true,
      })
    ).toEqual(["ai", "on-device"]);
  });

  it("uses on-device first when offline (excluding local AI endpoints)", () => {
    expect(
      resolveTranslationEngines({
        preference: "auto",
        aiReady: true,
        online: false,
        localAI: false,
        onDeviceSupported: true,
      })
    ).toEqual(["on-device", "ai"]);
  });

  it("keeps local AI endpoints available offline", () => {
    expect(
      resolveTranslationEngines({
        preference: "auto",
        aiReady: true,
        online: false,
        localAI: true,
        onDeviceSupported: true,
      })
    ).toEqual(["ai", "on-device"]);
  });

  it("respects explicit engine preferences", () => {
    expect(
      resolveTranslationEngines({
        preference: "ai",
        aiReady: true,
        online: false,
        localAI: false,
        onDeviceSupported: true,
      })
    ).toEqual(["ai"]);
    expect(
      resolveTranslationEngines({
        preference: "ai",
        aiReady: false,
        online: true,
        localAI: false,
        onDeviceSupported: true,
      })
    ).toEqual([]);
    expect(
      resolveTranslationEngines({
        preference: "on-device",
        aiReady: true,
        online: true,
        localAI: false,
        onDeviceSupported: true,
      })
    ).toEqual(["on-device"]);
    expect(
      resolveTranslationEngines({
        preference: "on-device",
        aiReady: true,
        online: true,
        localAI: false,
        onDeviceSupported: false,
      })
    ).toEqual([]);
  });

  it("returns no engines when nothing is available", () => {
    expect(
      resolveTranslationEngines({
        preference: "auto",
        aiReady: false,
        online: true,
        localAI: false,
        onDeviceSupported: false,
      })
    ).toEqual([]);
  });
});
