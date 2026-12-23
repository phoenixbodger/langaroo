import type { LanguageCode } from "./language";

export interface Article {
  id: string;
  title: string;
  language: LanguageCode;
  /** Markdown / plain text body */
  content: string;
  tags: string[];
  sourceUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export type ArticleInput = Omit<Article, "id" | "createdAt" | "updatedAt">;
