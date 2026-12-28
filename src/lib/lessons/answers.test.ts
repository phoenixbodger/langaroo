import { describe, expect, it } from "vitest";
import { convertChineseScript, loadChineseConverter } from "@/lib/chinese";
import { isAnswerCorrect } from "./answers";

describe("isAnswerCorrect", () => {
  it("ignores case, punctuation and extra spaces", () => {
    expect(isAnswerCorrect("  ¡Hola,  mundo! ", "hola mundo")).toBe(true);
    expect(isAnswerCorrect("adiós", "hola mundo")).toBe(false);
  });

  it("accepts pipe-separated alternatives", () => {
    expect(isAnswerCorrect("我学习中文", "我学中文 | 我学习中文")).toBe(true);
    expect(isAnswerCorrect("我学习中文", "我学中文")).toBe(false);
  });

  it("ignores CJK punctuation when comparing answers", () => {
    expect(isAnswerCorrect("我学中文。", "我学中文")).toBe(true);
    expect(isAnswerCorrect("我学中文", "我学中文。 | 我学习中文。")).toBe(true);
  });

  it("treats empty answers as incorrect", () => {
    expect(isAnswerCorrect("", "hola")).toBe(false);
    expect(isAnswerCorrect("   ", "hola")).toBe(false);
  });

  it("accepts either Chinese script when displaying Traditional", async () => {
    await loadChineseConverter("traditional");
    const convert = (text: string) =>
      convertChineseScript(text, "traditional");
    expect(isAnswerCorrect("我学中文", "我学中文", convert)).toBe(true);
    expect(isAnswerCorrect("我學中文", "我学中文", convert)).toBe(true);
    expect(isAnswerCorrect("我学习中文", "我學中文 | 我学习中文", convert)).toBe(
      true
    );
  });

  it("accepts either Chinese script when displaying Simplified", async () => {
    await loadChineseConverter("simplified");
    const convert = (text: string) => convertChineseScript(text, "simplified");
    expect(isAnswerCorrect("我學中文", "我學中文", convert)).toBe(true);
    expect(isAnswerCorrect("我学中文", "我學中文", convert)).toBe(true);
  });
});
