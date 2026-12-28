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
  model: "gemini-3.5-flash-lite",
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

  it("migrates a saved gemma-4-31b to the new default", () => {
    const migrated = migratePersistedSettings(
      { ai: { ...GOOGLE_AI, apiKey: "AIza-own", model: "gemma-4-31b" } },
      3
    ) as { ai: typeof GOOGLE_AI };
    expect(migrated.ai.model).toBe(DEFAULT_AI_SETTINGS.model);
    expect(migrated.ai.model).toBe("gemini-3.5-flash-lite");
    expect(migrated.ai.apiKey).toBe("AIza-own");
    expect(migrated.ai.provider).toBe("google");
  });

  it("keeps the other Google models, custom models and other providers untouched", () => {
    for (const model of ["gemini-helium", "gemini-4-neon", "gemini-4-carbon"]) {
      const google = { ...GOOGLE_AI, model };
      expect(migratePersistedSettings({ ai: google }, 3)).toEqual({ ai: google });
    }
    const custom = { ...GOOGLE_AI, model: "my-custom-model" };
    expect(migratePersistedSettings({ ai: custom }, 3)).toEqual({ ai: custom });
    const openrouter = { ...OPENROUTER_AI, model: "gemma-4-31b" };
    expect(migratePersistedSettings({ ai: openrouter }, 3)).toEqual({
      ai: openrouter,
    });
  });

  it("does nothing for the current version or invalid input", () => {
    const persisted = { ai: { ...GOOGLE_AI, model: "gemma-4-31b" } };
    expect(migratePersistedSettings(persisted, 4)).toEqual(persisted);
    expect(migratePersistedSettings(null, 1)).toBeNull();
    expect(migratePersistedSettings("nope", 1)).toBe("nope");
  });
});
