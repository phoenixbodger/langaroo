import type { LanguageCode, ReferenceCategory } from "@/types";

/** Raw definition of a built-in reference entry (shipped in the bundle) */
export interface BuiltInSeed {
  language: LanguageCode | "all";
  category: ReferenceCategory;
  title: string;
  content: string;
  tags: string[];
}
