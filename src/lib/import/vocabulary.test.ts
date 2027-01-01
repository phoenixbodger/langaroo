import { describe, expect, it } from "vitest";
import {
  VocabularyImportError,
  detectVocabularyFormat,
  listNameFromFileName,
  parseVocabularyFile,
} from "./vocabulary";

const file = (content: string | Uint8Array, name: string, type = "") =>
  new File([typeof content === "string" ? content : content.slice()], name, {
    type,
  });

describe("detectVocabularyFormat", () => {
  it("detects formats by extension, then MIME type", () => {
    expect(detectVocabularyFormat("JLPT_N5.CSV")).toBe("csv");
    expect(detectVocabularyFormat("deck.tsv")).toBe("tsv");
    expect(detectVocabularyFormat("notes.md")).toBe("md");
    expect(detectVocabularyFormat("words.json")).toBe("json");
    expect(detectVocabularyFormat("upload", "text/csv; charset=utf-8")).toBe("csv");
    expect(detectVocabularyFormat("terms", "application/json")).toBe("json");
    expect(detectVocabularyFormat("archive.zip", "application/zip")).toBeNull();
  });
});

describe("listNameFromFileName", () => {
  it("turns file names into readable list names", () => {
    expect(listNameFromFileName("JLPT_N5_words.csv")).toBe("JLPT N5 words");
    expect(listNameFromFileName("notes.txt")).toBe("notes");
    expect(listNameFromFileName(".csv")).toBe("Imported vocabulary");
  });
});

describe("parseVocabularyFile", () => {
  it("parses CSV with a header row", async () => {
    const parsed = await parseVocabularyFile(
      file(
        "word,definition,phonetics\n购物,shopping,Gòuwù\n猫,cat,māo\n",
        "zh.csv",
        "text/csv"
      )
    );
    expect(parsed.format).toBe("csv");
    expect(parsed.words).toHaveLength(2);
    expect(parsed.words[0]).toMatchObject({
      term: "购物",
      definition: "shopping",
      phonetics: "Gòuwù",
    });
    expect(parsed.words[1]).toMatchObject({
      term: "猫",
      definition: "cat",
      phonetics: "māo",
    });
    expect(parsed.words[0].example).toBeUndefined();
    expect(parsed.words[0].tags).toEqual([]);
    expect(parsed.skipped).toBe(0);
    expect(parsed.language).toBe("zh");
  });

  it("parses headerless CSV rows positionally (word, definition, phonetics)", async () => {
    const parsed = await parseVocabularyFile(
      file("购物,shopping,Gòuwù\nllave,key,ˈʎa.βe\n", "words.csv")
    );
    expect(parsed.words.map((word) => [word.term, word.definition, word.phonetics])).toEqual([
      ["购物", "shopping", "Gòuwù"],
      ["llave", "key", "ˈʎa.βe"],
    ]);
    expect(parsed.language).toBeNull();
  });

  it("handles quoted fields, escaped quotes and blank phonetics", async () => {
    const parsed = await parseVocabularyFile(
      file(
        'word,definition,phonetics\n"ir","to go, to leave",\n"decir ""hola""",to say hi,\n',
        "verbs.csv"
      )
    );
    expect(parsed.words.map((word) => [word.term, word.definition, word.phonetics])).toEqual([
      ["ir", "to go, to leave", undefined],
      ['decir "hola"', "to say hi", undefined],
    ]);
  });

  it("accepts header synonyms, any column order and extra columns", async () => {
    const parsed = await parseVocabularyFile(
      file(
        "meaning,Front,example,sentence translation,notes,tags,reading\n" +
          "good,好的,好的东西,good things,mnemonic,adj;common,hǎo de\n",
        "a.csv"
      )
    );
    expect(parsed.words[0]).toMatchObject({
      term: "好的",
      definition: "good",
      phonetics: "hǎo de",
      example: "好的东西",
      exampleTranslation: "good things",
      notes: "mnemonic",
      tags: ["adj", "common"],
    });
  });

  it("detects semicolon-delimited CSV from Excel locales", async () => {
    const parsed = await parseVocabularyFile(
      file("word;definition;phonetics\ncasa;house;ˈkasa\n", "es.csv")
    );
    expect(parsed.words[0]).toMatchObject({
      term: "casa",
      definition: "house",
      phonetics: "ˈkasa",
    });
  });

  it("parses TSV files and tab-separated TXT", async () => {
    const tsv = await parseVocabularyFile(
      file("word\tdefinition\tphonetics\nllave\tkey\tʎaβe\n", "deck.tsv")
    );
    expect(tsv.format).toBe("tsv");
    expect(tsv.words[0]).toMatchObject({
      term: "llave",
      definition: "key",
      phonetics: "ʎaβe",
    });

    const txt = await parseVocabularyFile(
      file("term\tdefinition\nkey\tla llave\n", "notes.txt")
    );
    expect(txt.words[0]).toMatchObject({ term: "key", definition: "la llave" });
  });

  it("decodes GBK CSV files", async () => {
    // "购物,shopping" encoded as GBK rather than UTF-8
    const bytes = new Uint8Array([
      0xb9, 0xba, 0xce, 0xef, 0x2c, 0x73, 0x68, 0x6f, 0x70, 0x70, 0x69, 0x6e,
      0x67,
    ]);
    const parsed = await parseVocabularyFile(file(bytes, "zh.csv"));
    expect(parsed.words[0]).toMatchObject({
      term: "购物",
      definition: "shopping",
    });
  });

  it("skips rows without a word and duplicate terms", async () => {
    const parsed = await parseVocabularyFile(
      file(
        "购物,shopping,Gòuwù\n购物,shopping again,Gòuwù\n,no term,\n",
        "dupes.csv"
      )
    );
    expect(parsed.words).toHaveLength(1);
    expect(parsed.skipped).toBe(2);
  });

  it("parses plain text and Markdown lists", async () => {
    const txt = await parseVocabularyFile(
      file("la llave - key\nel coche: car\nagua = water\nsolo\n\n", "es.txt")
    );
    expect(txt.words.map((word) => [word.term, word.definition])).toEqual([
      ["la llave", "key"],
      ["el coche", "car"],
      ["agua", "water"],
      ["solo", ""],
    ]);

    const md = await parseVocabularyFile(
      file("# My list\n\n- 购物 - shopping\n* 猫: cat\n1. 狗 — dog\n", "words.md")
    );
    expect(md.words.map((word) => [word.term, word.definition])).toEqual([
      ["购物", "shopping"],
      ["猫", "cat"],
      ["狗", "dog"],
    ]);
    expect(md.language).toBe("zh");
  });

  it("parses JSON arrays and { words } objects", async () => {
    const array = await parseVocabularyFile(
      file(
        JSON.stringify([
          {
            word: "购物",
            definition: "shopping",
            phonetics: "Gòuwù",
            tags: ["noun", "daily"],
          },
          { term: "猫", meaning: "cat" },
          "狗",
        ]),
        "words.json",
        "application/json"
      )
    );
    expect(array.format).toBe("json");
    expect(array.words).toHaveLength(3);
    expect(array.words[0]).toMatchObject({
      term: "购物",
      definition: "shopping",
      phonetics: "Gòuwù",
      tags: ["noun", "daily"],
    });
    expect(array.words[1]).toMatchObject({ term: "猫", definition: "cat" });
    expect(array.words[2]).toMatchObject({ term: "狗", definition: "" });

    const wrapped = await parseVocabularyFile(
      file(
        JSON.stringify({
          words: [{ term: "casa", definition: "house", tags: "noun;home" }],
        }),
        "list.json"
      )
    );
    expect(wrapped.words[0]).toMatchObject({
      term: "casa",
      definition: "house",
      tags: ["noun", "home"],
    });
  });

  it("rejects Langaroo backups and non-list JSON", async () => {
    const backup = JSON.stringify({ app: "langaroo", version: 1, data: {} });
    await expect(
      parseVocabularyFile(file(backup, "langaroo-backup.json"))
    ).rejects.toThrow(/backup/i);

    await expect(
      parseVocabularyFile(file("{not json", "bad.json"))
    ).rejects.toMatchObject({ code: "parse-failed" });
    await expect(
      parseVocabularyFile(file('{"hello": 1}', "obj.json"))
    ).rejects.toMatchObject({ code: "parse-failed" });
  });

  it("reports unsupported and empty files with import errors", async () => {
    const unsupported = await parseVocabularyFile(
      file("PK", "archive.zip", "application/zip")
    ).catch((error: unknown) => error);
    expect(unsupported).toBeInstanceOf(VocabularyImportError);
    expect(unsupported).toMatchObject({ code: "unsupported" });

    await expect(
      parseVocabularyFile(file("   \n\n", "blank.csv"))
    ).rejects.toMatchObject({ code: "no-words" });
    await expect(
      parseVocabularyFile(file(",missing word,\n", "rows.csv"))
    ).rejects.toMatchObject({ code: "no-words" });
  });
});

