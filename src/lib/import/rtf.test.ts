import { describe, expect, it } from "vitest";
import { parseRtf } from "./rtf";

const bytes = (text: string) => new TextEncoder().encode(text);

describe("parseRtf", () => {
  it("extracts text and paragraph breaks, skipping formatting groups", () => {
    // "l\'ednea" is "línea" in the default windows-1252 code page
    const rtf =
      "{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Arial;}}{\\colortbl;\\red0\\green0\\blue0;}{\\*\\generator Test;}\\pard\\b Hola\\b0\\par Segunda \\i l\\'ednea\\i0.}";
    expect(parseRtf(bytes(rtf))).toBe("Hola\nSegunda línea.");
  });

  it("decodes \\'hh escapes with the document code page", () => {
    expect(parseRtf(bytes("{\\rtf1\\ansi\\ansicpg1252 Caf\\'e9}"))).toBe("Café");
    expect(parseRtf(bytes("{\\rtf1\\ansi\\ansicpg936 \\'d6\\'d0\\'ce\\'c4}"))).toBe(
      "中文"
    );
  });

  it("decodes \\uN unicode escapes and skips their fallback", () => {
    expect(parseRtf(bytes("{\\rtf1\\ansi\\uc1 Caf\\u233? \\u-1279?}"))).toBe(
      "Café ﬁ"
    );
  });

  it("handles escaped control symbols and tabs", () => {
    expect(parseRtf(bytes("{\\rtf1 a \\\\ b \\{ c \\}\\tab d}"))).toBe(
      "a \\ b { c }\td"
    );
  });

  it("skips the info group", () => {
    expect(
      parseRtf(bytes("{\\rtf1{\\info{\\title Hidden}{\\author Me}}Visible text}"))
    ).toBe("Visible text");
  });
});
