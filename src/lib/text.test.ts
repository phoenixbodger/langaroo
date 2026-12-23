import { describe, expect, it } from "vitest";
import { markdownToPlainText, segmentWords, splitSentences } from "./text";

describe("markdownToPlainText", () => {
  it("strips markdown syntax while keeping the text", () => {
    const plain = markdownToPlainText(
      "# Title\n\nSome **bold** and *italic* text with a [link](https://example.com).\n\n- item one\n- item two"
    );
    expect(plain).toContain("Title");
    expect(plain).toContain("Some bold and italic text with a link.");
    expect(plain).not.toContain("**");
    expect(plain).not.toContain("](https");
  });
});

describe("splitSentences", () => {
  it("splits on sentence terminators", () => {
    expect(splitSentences("Hola mundo. ¿Cómo estás? Bien!")).toEqual([
      "Hola mundo.",
      "¿Cómo estás?",
      "Bien!",
    ]);
  });

  it("splits CJK text without spaces", () => {
    expect(splitSentences("我喜欢阅读。你呢？")).toEqual([
      "我喜欢阅读。",
      "你呢？",
    ]);
  });

  it("does not split decimals or abbreviations followed by non-space", () => {
    expect(splitSentences("El precio es 3.14 euros.")).toEqual([
      "El precio es 3.14 euros.",
    ]);
  });

  it("treats line breaks as chunk boundaries", () => {
    expect(splitSentences("Title\nBody text")).toEqual(["Title", "Body text"]);
  });

  it("returns an empty array for blank input", () => {
    expect(splitSentences("   \n  ")).toEqual([]);
  });
});

describe("segmentWords", () => {
  it("covers the full input with word flags", () => {
    const text = "Hola, mundo!";
    const tokens = segmentWords(text, "es");
    expect(tokens.map((token) => token.text).join("")).toBe(text);
    expect(tokens.some((token) => token.isWord && token.text === "Hola")).toBe(
      true
    );
  });
});
