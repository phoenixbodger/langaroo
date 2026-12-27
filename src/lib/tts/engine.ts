import type { TTSEngine } from "@/types";

export type ResolvedTTSEngine = "browser" | "azure";

/**
 * Choose the speech backend: an explicit preference, or "auto" which uses
 * Azure Speech when configured and online and falls back to the browser's
 * built-in voices. Returns null when nothing is usable.
 */
export function resolveTTSEngine({
  preference,
  azureReady,
  online,
  browserSupported,
}: {
  preference: TTSEngine;
  azureReady: boolean;
  online: boolean;
  browserSupported: boolean;
}): ResolvedTTSEngine | null {
  const azure = azureReady && online;
  if (preference === "azure") return azure ? "azure" : null;
  if (preference === "browser") return browserSupported ? "browser" : null;
  if (azure) return "azure";
  return browserSupported ? "browser" : null;
}
