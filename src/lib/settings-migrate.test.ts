import { describe, expect, it } from "vitest";
import { DEFAULT_AI_SETTINGS } from "@/lib/constants";
import { migratePersistedSettings } from "./settings-migrate";

const OPENROUTER_AI = {
  provider: "openrouter" as const,
  baseUrl: "https://openrouter.ai/api/v1",
  apiKey: "",
  model: "openai/gpt-4o-mini",
  temperature: 0.7,
};

const GOOGLE_AI = {
  provider: "google" as const,
  baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
  apiKey: "",
  model: "gemma-4-31b",
  temperature: 0.7,
};

describe("migratePersistedSettings", () => {
  it("resets a stale OpenRouter provider with no key to the defaults", () => {
    const migrated = migratePersistedSettings(
      { activeLanguage: "zh", ai: OPENROUTER_AI },
      1
    ) as { activeLanguage: string; ai: typeof DEFAULT_AI_SETTINGS };
    expect(migrated.ai).toEqual(DEFAULT_AI_SETTINGS);
    expect(migrated.activeLanguage).toBe("zh");
  });

  it("keeps OpenRouter when the user entered their own key", () => {
    const ai = { ...OPENROUTER_AI, apiKey: "sk-or-own" };
    const migrated = migratePersistedSettings({ ai }, 1) as { ai: typeof ai };
    expect(migrated.ai).toEqual(ai);
  });

  it("keeps Google Gemini with no key (shared key is used)", () => {
    const ai = { ...OPENROUTER_AI, provider: "google" as const };
    const migrated = migratePersistedSettings({ ai }, 1) as { ai: typeof ai };
    expect(migrated.ai).toEqual(ai);
  });

  it("migrates removed Google models to the new default", () => {
    for (const model of ["gemini-helium", "gemini-4-neon", "gemini-4-carbon"]) {
      const migrated = migratePersistedSettings(
        { ai: { ...GOOGLE_AI, apiKey: "AIza-own", model } },
        2
      ) as { ai: typeof GOOGLE_AI };
      expect(migrated.ai.model).toBe(DEFAULT_AI_SETTINGS.model);
      expect(migrated.ai.apiKey).toBe("AIza-own");
      expect(migrated.ai.provider).toBe("google");
    }
  });

  it("keeps a custom Google model and other providers untouched", () => {
    const custom = { ...GOOGLE_AI, model: "my-custom-model" };
    expect(migratePersistedSettings({ ai: custom }, 2)).toEqual({ ai: custom });
    const openrouter = { ...OPENROUTER_AI, model: "gemini-helium" };
    expect(migratePersistedSettings({ ai: openrouter }, 2)).toEqual({
      ai: openrouter,
    });
  });

  it("does nothing for the current version or invalid input", () => {
    const persisted = { ai: { ...GOOGLE_AI, model: "gemini-helium" } };
    expect(migratePersistedSettings(persisted, 3)).toEqual(persisted);
    expect(migratePersistedSettings(null, 1)).toBeNull();
    expect(migratePersistedSettings("nope", 1)).toBe("nope");
  });
});
