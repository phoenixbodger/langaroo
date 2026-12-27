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

  it("does nothing for version 2 or invalid input", () => {
    const persisted = { ai: OPENROUTER_AI };
    expect(migratePersistedSettings(persisted, 2)).toEqual(persisted);
    expect(migratePersistedSettings(null, 1)).toBeNull();
    expect(migratePersistedSettings("nope", 1)).toBe("nope");
  });
});
