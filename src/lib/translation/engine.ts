import type { TranslationEngine } from "@/types";

export type ResolvedTranslationEngine = "ai" | "on-device";

/** True for localhost / private-network AI endpoints that work without internet */
export function isLocalAIBaseUrl(baseUrl: string): boolean {
  try {
    const host = new URL(baseUrl).hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "::1" ||
      host === "[::1]" ||
      host.startsWith("127.") ||
      host.endsWith(".local")
    ) {
      return true;
    }
    return (
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    );
  } catch {
    return false;
  }
}

/**
 * Return engines to try in order for the chosen preference.
 * "auto" uses AI when configured and reachable, then falls back to the
 * on-device translator (and vice versa when offline).
 */
export function resolveTranslationEngines({
  preference,
  aiReady,
  online,
  localAI,
  onDeviceSupported,
}: {
  preference: TranslationEngine;
  aiReady: boolean;
  online: boolean;
  localAI: boolean;
  onDeviceSupported: boolean;
}): ResolvedTranslationEngine[] {
  if (preference === "ai") return aiReady ? ["ai"] : [];
  if (preference === "on-device") {
    return onDeviceSupported ? ["on-device"] : [];
  }
  if (aiReady && (online || localAI)) {
    return onDeviceSupported ? ["ai", "on-device"] : ["ai"];
  }
  if (onDeviceSupported) {
    return aiReady ? ["on-device", "ai"] : ["on-device"];
  }
  return aiReady ? ["ai"] : [];
}
