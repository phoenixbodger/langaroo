import { describe, expect, it } from "vitest";
import type { LanguageCode, VocabularySentence } from "@/types";
import {
  SENTENCE_EXPORT_FORMATS,
  buildSentenceExport,
  csvField,
  sentenceExportSlug,
  sentencesToCsv,
  sentencesToJson,
  sentencesToMarkdown,
} from "./sentences";

function makeSentence(
  text: string,
  translation: string,
  terms: string[] = [],
  language: LanguageCode = "es"
): VocabularySentence {
  return {
    id: text,
    listId: "list-1",
    language,
    text,
    translation,
    terms,
    createdAt: 0,
    updatedAt: 0,
  };
}

const SENTENCES = [
  makeSentence("La llave del viaje.", "The key of the trip.", [
    "la llave",
    "el viaje",
  ]),
  makeSentence("El viaje fue temprano.", "The trip was early.", [
    "el viaje",
    "temprano",
  ]),
];

const META = {
  listName: "La llave",
  language: "es" as LanguageCode,
  date: new Date(2027, 0, 1),
};

describe("sentenceExportSlug", () => {
  it("lowercases, strips accents and collapses separators", () => {
    expect(sentenceExportSlug("¡La Llave!")).toBe("la-llave");
    expect(sentenceExportSlug("  Shopping  Words ")).toBe("shopping-words");
  });

  it("keeps letters from other scripts", () => {
    expect(sentenceExportSlug("中文 单词")).toBe("中文-单词");
  });

  it("falls back to a generic name when nothing is left", () => {
    expect(sentenceExportSlug("")).toBe("vocabulary");
    expect(sentenceExportSlug("!!!")).toBe("vocabulary");
  });
});

describe("csvField", () => {
  it("leaves plain values untouched", () => {
    expect(csvField("La llave")).toBe("La llave");
  });

  it("quotes fields with commas, quotes or line breaks", () => {
    expect(csvField("Hola, mundo")).toBe('"Hola, mundo"');
    expect(csvField('Say "hola"')).toBe('"Say ""hola"""');
    expect(csvField("line one\nline two")).toBe('"line one\nline two"');
  });

  it("quotes fields with leading or trailing whitespace", () => {
    expect(csvField(" padded ")).toBe('" padded "');
  });
});

describe("sentencesToCsv", () => {
  it("writes a header and one row per sentence with CRLF line endings", () => {
    const csv = sentencesToCsv(SENTENCES);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("sentence,translation,words");
    expect(lines[1]).toBe(
      "La llave del viaje.,The key of the trip.,la llave | el viaje"
    );
    expect(lines[2]).toBe(
      "El viaje fue temprano.,The trip was early.,el viaje | temprano"
    );
    expect(csv.endsWith("\r\n")).toBe(true);
  });

  it("quotes sentences that contain commas", () => {
    const csv = sentencesToCsv([
      makeSentence("Hola, mundo.", "Hello, world.", []),
    ]);
    expect(csv).toContain('"Hola, mundo.","Hello, world.",');
  });

  it("handles sentences without a translation", () => {
    const csv = sentencesToCsv([makeSentence("Sin traducción.", "", [])]);
    expect(csv).toContain("Sin traducción.,,");
  });
});

describe("sentencesToMarkdown", () => {
  it("writes a title, summary line and numbered sentences", () => {
    const markdown = sentencesToMarkdown(SENTENCES, META);
    expect(markdown).toContain("# Practice sentences: La llave");
    expect(markdown).toContain("Spanish (Español) · 2 sentences");
    expect(markdown).toContain("exported 2027-01-01");
    expect(markdown).toContain("1. La llave del viaje.");
    expect(markdown).toContain("   — The key of the trip.");
    expect(markdown).toContain("2. El viaje fue temprano.");
  });

  it("uses the singular for one sentence and omits empty translations", () => {
    const markdown = sentencesToMarkdown(
      [makeSentence("Sin traducción.", "", [])],
      { ...META, listName: "  " }
    );
    expect(markdown).toContain("# Practice sentences: Vocabulary list");
    expect(markdown).toContain("1 sentence");
    expect(markdown).toContain("1. Sin traducción.");
    expect(markdown).not.toContain("—");
  });
});

describe("sentencesToJson", () => {
  it("includes the list, language, date and every sentence", () => {
    const parsed = JSON.parse(sentencesToJson(SENTENCES, META)) as {
      app: string;
      exportedAt: string;
      list: { name: string; language: string };
      sentences: { text: string; translation: string; words: string[] }[];
    };
    expect(parsed.app).toBe("langaroo");
    expect(parsed.exportedAt).toBe(META.date.toISOString());
    expect(parsed.list).toEqual({ name: "La llave", language: "es" });
    expect(parsed.sentences).toEqual([
      {
        text: "La llave del viaje.",
        translation: "The key of the trip.",
        words: ["la llave", "el viaje"],
      },
      {
        text: "El viaje fue temprano.",
        translation: "The trip was early.",
        words: ["el viaje", "temprano"],
      },
    ]);
  });
});

describe("buildSentenceExport", () => {
  it("names the file after the list, date and extension", () => {
    expect(
      buildSentenceExport(SENTENCES, "csv", {
        ...META,
        listName: "¡La Llave!",
      }).filename
    ).toBe("la-llave-sentences-2027-01-01.csv");
    expect(buildSentenceExport(SENTENCES, "markdown", META).filename).toBe(
      "la-llave-sentences-2027-01-01.md"
    );
    expect(
      buildSentenceExport(SENTENCES, "json", { ...META, listName: "" })
        .filename
    ).toBe("vocabulary-sentences-2027-01-01.json");
  });

  it("sets a matching MIME type per format", () => {
    expect(buildSentenceExport(SENTENCES, "csv", META).mimeType).toBe(
      "text/csv;charset=utf-8"
    );
    expect(buildSentenceExport(SENTENCES, "markdown", META).mimeType).toBe(
      "text/markdown;charset=utf-8"
    );
    expect(buildSentenceExport(SENTENCES, "json", META).mimeType).toBe(
      "application/json"
    );
  });

  it("adds a UTF-8 BOM to CSV but not to the other formats", () => {
    expect(
      buildSentenceExport(SENTENCES, "csv", META).content.startsWith("\uFEFF")
    ).toBe(true);
    expect(
      buildSentenceExport(SENTENCES, "markdown", META).content.startsWith(
        "\uFEFF"
      )
    ).toBe(false);
    expect(
      buildSentenceExport(SENTENCES, "json", META).content.startsWith("\uFEFF")
    ).toBe(false);
  });

  it("exports an empty list without failing", () => {
    expect(sentencesToCsv([])).toBe("sentence,translation,words\r\n");
    expect(sentencesToMarkdown([], META)).toContain("0 sentences");
    expect(JSON.parse(sentencesToJson([], META)).sentences).toEqual([]);
  });

  it("offers every format in the export menu", () => {
    expect(SENTENCE_EXPORT_FORMATS.map((entry) => entry.format)).toEqual([
      "csv",
      "markdown",
      "json",
    ]);
  });
});
