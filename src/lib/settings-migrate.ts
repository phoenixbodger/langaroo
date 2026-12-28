import { DEFAULT_AI_SETTINGS } from "@/lib/constants";
import type { AISettings } from "@/types";

/**
 * Google model that is not available on the Gemini API (requests return 404).
 * It was the app default and the result of the previous migration, so saved
 * copies are switched to the current default.
 */
const REMOVED_GOOGLE_MODELS = new Set(["gemma-4-31b"]);

/**
 * Migrate settings persisted by older versions of the app.
 *
 * Version 1 → 2: the shared OpenRouter key was removed. A saved OpenRouter
 * provider with no personal key was relying on that shared key, so reset the
 * AI provider to the defaults (Google Gemini, which has a shared key). Users
 * who entered their own key keep their configuration.
 *
 * Version 3 → 4: gemma-4-31b is not available on the Gemini API (404), so
 * gemini-3.5-flash-lite is the default with gemma-4-31b as its backup. A saved
 * gemma-4-31b is switched to the new default; the other Google models
 * (gemini-helium, gemini-4-neon, gemini-4-carbon), keys, custom model names
 * and other providers are left untouched.
 */
export function migratePersistedSettings(
  persisted: unknown,
  version: number
): unknown {
  if (!persisted || typeof persisted !== "object") return persisted;
  const next = { ...(persisted as Record<string, unknown>) };
  if (version < 2) {
    const ai = next.ai as Partial<AISettings> | undefined;
    if (ai?.provider === "openrouter" && !ai.apiKey?.trim()) {
      next.ai = { ...DEFAULT_AI_SETTINGS };
    }
  }
  if (version < 4) {
    const ai = next.ai as Partial<AISettings> | undefined;
    if (
      ai?.provider === "google" &&
      typeof ai.model === "string" &&
      REMOVED_GOOGLE_MODELS.has(ai.model.trim())
    ) {
      next.ai = { ...(ai as AISettings), model: DEFAULT_AI_SETTINGS.model };
    }
  }
  return next;
}
