"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createArticle,
  deleteArticle,
  listArticles,
  updateArticle,
} from "@/lib/db/articles";
import type { Article, ArticleInput } from "@/types";

/**
 * Loads all articles from IndexedDB and exposes CRUD helpers.
 * Callers filter client-side (the dataset is small and local).
 */
export function useArticles() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setArticles(await listArticles());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addArticle = useCallback(
    async (input: ArticleInput): Promise<Article> => {
      const article = await createArticle(input);
      setArticles((prev) => [article, ...prev]);
      return article;
    },
    []
  );

  const editArticle = useCallback(
    async (id: string, patch: Partial<ArticleInput>): Promise<Article | undefined> => {
      const updated = await updateArticle(id, patch);
      if (updated) {
        setArticles((prev) =>
          prev
            .map((article) => (article.id === updated.id ? updated : article))
            .sort((a, b) => b.updatedAt - a.updatedAt)
        );
      }
      return updated;
    },
    []
  );

  const removeArticle = useCallback(async (id: string): Promise<void> => {
    await deleteArticle(id);
    setArticles((prev) => prev.filter((article) => article.id !== id));
  }, []);

  return { articles, loading, refresh, addArticle, editArticle, removeArticle };
}
