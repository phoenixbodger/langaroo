import { db } from "./index";
import type { PhoneticRun, LanguageCode } from "@/types";
import { simpleHash } from "@/lib/utils";

export function phoneticsCacheKey(
  language: LanguageCode,
  text: string
): string {
  return `${language}:${simpleHash(text)}`;
}

export async function getCachedPhonetics(
  key: string
): Promise<PhoneticRun[] | undefined> {
  const entry = await db.phoneticCache.get(key);
  return entry?.runs;
}

export async function setCachedPhonetics(
  key: string,
  runs: PhoneticRun[]
): Promise<void> {
  await db.phoneticCache.put({ key, runs, createdAt: Date.now() });
}

export async function clearPhoneticsCache(): Promise<void> {
  await db.phoneticCache.clear();
}
