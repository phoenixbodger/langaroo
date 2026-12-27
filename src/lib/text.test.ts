import { describe, expect, it } from "vitest";
import {
  markdownToPlainText,
  segmentWords,
  segmentWithIntl,
  splitSentences,
} from "./text";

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

  it("skips chunks without any speakable content", () => {
    expect(splitSentences("你好。\n……\n★ ★\nHola!")).toEqual([
      "你好。",
      "Hola!",
    ]);
    expect(splitSentences("……\n—\n***")).toEqual([]);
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

describe("segmentWithIntl", () => {
  it("segments Chinese into words with Intl.Segmenter", () => {
    const tokens = segmentWithIntl("语言是文化的钥匙。", "zh");
    expect(tokens?.map((token) => token.text).join("")).toBe("语言是文化的钥匙。");
    expect(
      tokens?.some((token) => token.isWord && token.text === "语言")
    ).toBe(true);
    expect(
      tokens?.some((token) => token.isWord && token.text === "钥匙")
    ).toBe(true);
  });
});
