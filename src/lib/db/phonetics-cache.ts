import { db } from "./index";
import type { PhoneticRun, LanguageCode } from "@/types";
import { simpleHash } from "@/lib/utils";

/** Above this many cached sentences, the oldest entries are pruned */
const MAX_CACHE_ENTRIES = 5000;
const PRUNE_BATCH = 500;

/**
 * Bump when providers change the shape of their runs (e.g. Chinese switched
 * from character to word runs) so stale entries are ignored and recomputed.
 */
const CACHE_VERSION = 2;

export function phoneticsCacheKey(
  language: LanguageCode,
  text: string
): string {
  return `${language}:v${CACHE_VERSION}:${simpleHash(text)}`;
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

  const count = await db.phoneticCache.count();
  if (count > MAX_CACHE_ENTRIES) {
    const stale = await db.phoneticCache
      .orderBy("createdAt")
      .limit(PRUNE_BATCH)
      .primaryKeys();
    await db.phoneticCache.bulkDelete(stale);
  }
}

export async function clearPhoneticsCache(): Promise<void> {
  await db.phoneticCache.clear();
}
