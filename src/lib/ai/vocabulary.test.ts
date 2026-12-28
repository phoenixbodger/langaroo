import { describe, expect, it } from "vitest";
import {
  buildVocabularyMessages,
  parseGeneratedVocabulary,
} from "./vocabulary";

describe("buildVocabularyMessages", () => {
  it("embeds the article text, title, count and languages", () => {
    const messages = buildVocabularyMessages(
      "es",
      "El viaje",
      "El texto del artículo.",
      12,
      "English"
    );
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toContain("Spanish");
    expect(messages[0].content).toContain("IPA");
    expect(messages[0].content).toContain("English");
    expect(messages[1].content).toContain("El viaje");
    expect(messages[1].content).toContain("12 useful vocabulary items");
    expect(messages[1].content).toContain("El texto del artículo.");
  });
});

describe("parseGeneratedVocabulary", () => {
  it("parses fenced JSON arrays", () => {
    const raw =
      "```json\n" +
      JSON.stringify([
        {
          term: "la llave",
          definition: "the key",
          phonetics: "la ˈʝaβe",
          example: "La llave de la cultura.",
          exampleTranslation: "The key to culture.",
        },
      ]) +
      "\n```";
    expect(parseGeneratedVocabulary(raw)).toEqual([
      {
        term: "la llave",
        definition: "the key",
        phonetics: "la ˈʝaβe",
        example: "La llave de la cultura.",
        exampleTranslation: "The key to culture.",
      },
    ]);
  });

  it("skips invalid items, dedupes terms and drops empty optionals", () => {
    const raw = JSON.stringify([
      {
        term: "hola",
        definition: "hello",
        phonetics: "",
        example: " ",
        exampleTranslation: "",
      },
      { term: "HOLA", definition: "hi" },
      { term: "", definition: "nothing" },
      { term: "nada" },
      "not an object",
    ]);
    expect(parseGeneratedVocabulary(raw)).toEqual([
      {
        term: "hola",
        definition: "hello",
        phonetics: undefined,
        example: undefined,
        exampleTranslation: undefined,
      },
    ]);
  });

  it("accepts a words wrapper object", () => {
    const raw = '{"words":[{"term":"gato","definition":"cat"}]}';
    expect(parseGeneratedVocabulary(raw)).toEqual([
      { term: "gato", definition: "cat" },
    ]);
  });

  it("returns an empty list when there is no JSON", () => {
    expect(parseGeneratedVocabulary("sorry, no words here")).toEqual([]);
  });
});
