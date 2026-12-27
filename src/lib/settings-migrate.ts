import { DEFAULT_AI_SETTINGS } from "@/lib/constants";
import type { AISettings } from "@/types";

/**
 * Migrate settings persisted by older versions of the app.
 *
 * Version 1 → 2: the shared OpenRouter key was removed. A saved OpenRouter
 * provider with no personal key was relying on that shared key, so reset the
 * AI provider to the defaults (Google Gemini, which has a shared key). Users
 * who entered their own key keep their configuration.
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
  return next;
}
