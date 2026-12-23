import type { LanguageCode } from "./language";

export type ReferenceCategory =
  | "grammar"
  | "vocabulary"
  | "pronunciation"
  | "idioms"
  | "culture"
  | "other";

export interface Reference {
  id: string;
  /** "all" marks a general, language-agnostic reference */
  language: LanguageCode | "all";
  category: ReferenceCategory;
  title: string;
  /** Markdown content */
  content: string;
  tags: string[];
  isBuiltIn: boolean;
  createdAt: number;
  updatedAt: number;
}

export type ReferenceInput = Omit<
  Reference,
  "id" | "isBuiltIn" | "createdAt" | "updatedAt"
>;
