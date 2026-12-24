import { db } from "./index";
import type { LanguageCode } from "@/types";
import { simpleHash } from "@/lib/utils";

/** Above this many cached sentences, the oldest entries are pruned */
const MAX_CACHE_ENTRIES = 5000;
const PRUNE_BATCH = 500;

export function translationCacheKey(
  language: LanguageCode,
  target: string,
  sentence: string
): string {
  return `${language}:${target}:${simpleHash(sentence)}`;
}

export async function getCachedTranslations(
  keys: string[]
): Promise<Array<string | undefined>> {
  const entries = await db.translationCache.bulkGet(keys);
  return entries.map((entry) => entry?.translation);
}

export async function getCachedTranslation(
  key: string
): Promise<string | undefined> {
  const entry = await db.translationCache.get(key);
  return entry?.translation;
}

export async function setCachedTranslation(
  key: string,
  translation: string
): Promise<void> {
  await db.translationCache.put({ key, translation, createdAt: Date.now() });

  const count = await db.translationCache.count();
  if (count > MAX_CACHE_ENTRIES) {
    const stale = await db.translationCache
      .orderBy("createdAt")
      .limit(PRUNE_BATCH)
      .primaryKeys();
    await db.translationCache.bulkDelete(stale);
  }
}

export async function clearTranslationCache(): Promise<void> {
  await db.translationCache.clear();
}
