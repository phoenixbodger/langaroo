import { describe, expect, it } from "vitest";
import { assemblePdfText } from "./pdf";

function item(
  str: string,
  x: number,
  y: number,
  options: { width?: number; height?: number; hasEOL?: boolean } = {}
) {
  const height = options.height ?? 10;
  const width = options.width ?? str.length * 5;
  return {
    str,
    transform: [1, 0, 0, height, x, y],
    width,
    height,
    hasEOL: options.hasEOL,
  };
}

describe("assemblePdfText", () => {
  it("inserts spaces between items using the gap", () => {
    const items = [
      item("Hola", 72, 700, { width: 20 }),
      item("mundo.", 98, 700, { width: 30 }),
    ];
    expect(assemblePdfText(items)).toBe("Hola mundo.");
  });

  it("joins lines using hasEOL and breaks after sentence terminators", () => {
    const items = [
      item("First sentence.", 72, 700, { hasEOL: true }),
      item("Second one.", 72, 688),
    ];
    expect(assemblePdfText(items)).toBe("First sentence.\n\nSecond one.");
  });

  it("joins hard-wrapped lines back into a sentence", () => {
    const items = [
      item("The quick brown", 72, 700, { hasEOL: true }),
      item("fox jumps.", 72, 688),
    ];
    expect(assemblePdfText(items)).toBe("The quick brown fox jumps.");
  });

  it("removes hyphens at wrapped line ends", () => {
    const items = [item("exam-", 72, 700, { hasEOL: true }), item("ple", 72, 688)];
    expect(assemblePdfText(items)).toBe("example");
  });

  it("starts a new paragraph on large vertical gaps", () => {
    const items = [
      item("First line", 72, 700, { hasEOL: true }),
      item("continues here", 72, 678),
    ];
    expect(assemblePdfText(items)).toBe("First line\n\ncontinues here");
  });

  it("treats an empty line item as a paragraph break", () => {
    const items = [
      item("First paragraph", 72, 700, { hasEOL: true }),
      item("", 72, 688, { hasEOL: true }),
      item("Second paragraph", 72, 676),
    ];
    expect(assemblePdfText(items)).toBe("First paragraph\n\nSecond paragraph");
  });

  it("joins CJK items and wrapped lines without spaces", () => {
    const items = [
      item("我喜欢", 72, 700, { width: 30 }),
      item("阅读。", 105, 700, { width: 30, hasEOL: true }),
      item("语言是文化的", 72, 688, { width: 60, hasEOL: true }),
      item("钥匙。", 72, 676, { width: 30 }),
    ];
    expect(assemblePdfText(items)).toBe("我喜欢阅读。\n\n语言是文化的钥匙。");
  });

  it("ignores non-text items", () => {
    const items = [{ type: "beginMarkedContent" }, item("Hola.", 72, 700)];
    expect(assemblePdfText(items)).toBe("Hola.");
  });
});
