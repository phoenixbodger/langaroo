import type { TranslationEngine } from "@/types";

export type ResolvedTranslationEngine = "azure" | "ai" | "on-device";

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
 * "auto" prefers Azure Translator (cloud), then the AI provider, then the
 * on-device translator. Cloud engines are skipped when offline; local AI
 * endpoints and the on-device translator keep working offline.
 */
export function resolveTranslationEngines({
  preference,
  azureReady,
  aiReady,
  online,
  localAI,
  onDeviceSupported,
}: {
  preference: TranslationEngine;
  azureReady: boolean;
  aiReady: boolean;
  online: boolean;
  localAI: boolean;
  onDeviceSupported: boolean;
}): ResolvedTranslationEngine[] {
  const azure = azureReady && online;
  if (preference === "azure") return azure ? ["azure"] : [];
  if (preference === "ai") return aiReady ? ["ai"] : [];
  if (preference === "on-device") {
    return onDeviceSupported ? ["on-device"] : [];
  }
  const engines: ResolvedTranslationEngine[] = [];
  if (azure) engines.push("azure");
  if (aiReady && (online || localAI)) engines.push("ai");
  if (onDeviceSupported) engines.push("on-device");
  return engines;
}
