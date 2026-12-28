import type { LanguageCode } from "@/types";
import { getLanguage } from "@/lib/constants";
import { extractJson, type ChatCompletionMessage } from "./client";

/** A vocabulary item suggested by the AI from an article */
export interface GeneratedVocabularyWord {
  term: string;
  definition: string;
  phonetics?: string;
  example?: string;
  exampleTranslation?: string;
}

/**
 * Prompt that asks the model to pick useful vocabulary from an article and
 * return it as a JSON array of word objects.
 */
export function buildVocabularyMessages(
  languageCode: LanguageCode,
  articleTitle: string,
  articleText: string,
  count = 15,
  definitionLabel = "English"
): ChatCompletionMessage[] {
  const language = getLanguage(languageCode);
  return [
    {
      role: "system",
      content:
        `You extract vocabulary from ${language.name} texts for language learners. ` +
        "Respond with ONLY a JSON array, no prose, no markdown fences. " +
        'Each item: {"term": string, "definition": string, "phonetics": string, ' +
        '"example": string, "exampleTranslation": string}. ' +
        `Definitions and example translations must be concise and written in ${definitionLabel}. ` +
        `Phonetics must use ${language.phoneticsLabel}. ` +
        "Choose useful, frequent or level-appropriate words and short phrases; " +
        "skip proper nouns and trivial cognates. Use the base form of each word. " +
        "Do not repeat words.",
    },
    {
      role: "user",
      content:
        `Language: ${language.name}. Article title: ${articleTitle}.\n` +
        `Select ${count} useful vocabulary items from this text. ` +
        "For each item, quote the example sentence from the text when possible.\n\n" +
        `TEXT:\n${articleText.slice(0, 6000)}`,
    },
  ];
}

/** Convert the model's JSON array into vocabulary items */
export function parseGeneratedVocabulary(
  raw: string
): GeneratedVocabularyWord[] {
  const parsed = extractJson<unknown>(raw);
  const list = Array.isArray(parsed)
    ? parsed
    : parsed &&
        typeof parsed === "object" &&
        Array.isArray((parsed as { words?: unknown }).words)
      ? (parsed as { words: unknown[] }).words
      : null;
  if (!list) return [];

  const words: GeneratedVocabularyWord[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const term = typeof record.term === "string" ? record.term.trim() : "";
    const definition =
      typeof record.definition === "string" ? record.definition.trim() : "";
    if (!term || !definition) continue;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const phonetics =
      typeof record.phonetics === "string" ? record.phonetics.trim() : "";
    const example =
      typeof record.example === "string" ? record.example.trim() : "";
    const exampleTranslation =
      typeof record.exampleTranslation === "string"
        ? record.exampleTranslation.trim()
        : "";
    words.push({
      term,
      definition,
      phonetics: phonetics || undefined,
      example: example || undefined,
      exampleTranslation: exampleTranslation || undefined,
    });
  }
  return words;
}
