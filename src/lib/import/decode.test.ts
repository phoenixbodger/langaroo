import { describe, expect, it } from "vitest";
import { decodeText, normalizeText } from "./decode";

const utf8 = (text: string) => new TextEncoder().encode(text);

describe("decodeText", () => {
  it("decodes UTF-8 and strips a UTF-8 BOM", () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...utf8("Hola mundo")]);
    expect(decodeText(bytes)).toBe("Hola mundo");
  });

  it("decodes UTF-16 with a BOM", () => {
    const bytes = new Uint8Array([0xff, 0xfe, 0x48, 0x00, 0x69, 0x00]);
    expect(decodeText(bytes)).toBe("Hi");
  });

  it("decodes GBK/GB18030 Chinese text files", () => {
    // 中文 in GBK
    const bytes = new Uint8Array([0xd6, 0xd0, 0xce, 0xc4]);
    expect(decodeText(bytes)).toBe("中文");
  });

  it("falls back to windows-1252 for legacy single-byte text", () => {
    // "café" in windows-1252
    const bytes = new Uint8Array([0x63, 0x61, 0x66, 0xe9]);
    expect(decodeText(bytes)).toBe("café");
  });
});

describe("normalizeText", () => {
  it("normalizes newlines, nbsp, zero-width characters and blank lines", () => {
    expect(
      normalizeText("\uFEFFHola\u00A0mundo  \r\n\r\n\r\n\r\nAdiós\u200B")
    ).toBe("Hola mundo\n\nAdiós");
  });
});
