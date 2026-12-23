import { db } from "./index";
import type { Article, ArticleInput, LanguageCode } from "@/types";
import { createId } from "@/lib/utils";

export async function listArticles(
  language?: LanguageCode
): Promise<Article[]> {
  const all = language
    ? await db.articles.where("language").equals(language).toArray()
    : await db.articles.toArray();
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getArticle(id: string): Promise<Article | undefined> {
  return db.articles.get(id);
}

export async function createArticle(input: ArticleInput): Promise<Article> {
  const now = Date.now();
  const article: Article = {
    ...input,
    id: createId(),
    createdAt: now,
    updatedAt: now,
  };
  await db.articles.add(article);
  return article;
}

export async function updateArticle(
  id: string,
  patch: Partial<ArticleInput>
): Promise<Article | undefined> {
  const existing = await db.articles.get(id);
  if (!existing) return undefined;
  const updated: Article = {
    ...existing,
    ...patch,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: Date.now(),
  };
  await db.articles.put(updated);
  return updated;
}

export async function deleteArticle(id: string): Promise<void> {
  await db.articles.delete(id);
}

export async function countArticles(
  language?: LanguageCode
): Promise<number> {
  if (language) {
    return db.articles.where("language").equals(language).count();
  }
  return db.articles.count();
}
