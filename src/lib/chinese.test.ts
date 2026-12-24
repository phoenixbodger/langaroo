import { describe, expect, it, vi } from "vitest";
import { convertToPhonetics } from "@/lib/phonetics";
import { splitSentences } from "@/lib/text";
import {
  convertChineseScript,
  isChineseScriptActive,
  loadChineseConverter,
} from "./chinese";

describe("Chinese script conversion", () => {
  it("returns the text unchanged when the converter is not loaded yet", async () => {
    vi.resetModules();
    // Fresh module instance: no converter has been fetched in this copy
    const fresh = await import("./chinese");
    expect(
      fresh.convertChineseScript("语言是文化的钥匙。", "traditional")
    ).toBe("语言是文化的钥匙。");
  });

  it("keeps the text as written for the original script", () => {
    expect(convertChineseScript("语言是文化的钥匙。", "original")).toBe(
      "语言是文化的钥匙。"
    );
  });

  it("converts simplified Chinese to traditional", async () => {
    await loadChineseConverter("traditional");
    expect(convertChineseScript("语言是文化的钥匙。", "traditional")).toBe(
      "語言是文化的鑰匙。"
    );
  });

  it("converts traditional Chinese to simplified", async () => {
    await loadChineseConverter("simplified");
    expect(convertChineseScript("語言是文化的鑰匙。", "simplified")).toBe(
      "语言是文化的钥匙。"
    );
  });

  it("leaves non-Chinese text untouched", async () => {
    await loadChineseConverter("traditional");
    expect(convertChineseScript("iPhone 15 — café", "traditional")).toBe(
      "iPhone 15 — café"
    );
  });

  it("keeps the sentence count so manual translations stay aligned", async () => {
    await loadChineseConverter("traditional");
    const original = "语言是文化的钥匙。阅读让学习变得轻松！";
    const converted = convertChineseScript(original, "traditional");
    expect(converted).not.toBe(original);
    expect(splitSentences(converted)).toHaveLength(splitSentences(original).length);
  });

  it("still yields pinyin for converted text", async () => {
    await loadChineseConverter("traditional");
    const converted = convertChineseScript("语言是文化的钥匙。", "traditional");
    const result = await convertToPhonetics("zh", converted);
    expect(result.granularity).toBe("word");
    expect(result.runs.find((run) => run.text === "語言")?.phonetic).toBe(
      "yǔ yán"
    );
    expect(result.runs.map((run) => run.text).join("")).toBe(converted);
  });

  it("only activates for Chinese text", () => {
    expect(isChineseScriptActive("zh", "traditional")).toBe(true);
    expect(isChineseScriptActive("zh", "simplified")).toBe(true);
    expect(isChineseScriptActive("zh", "original")).toBe(false);
    expect(isChineseScriptActive("ja", "traditional")).toBe(false);
    expect(isChineseScriptActive("es", "simplified")).toBe(false);
  });
});
