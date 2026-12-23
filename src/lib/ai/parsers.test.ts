import { describe, expect, it } from "vitest";
import { extractJson } from "./client";
import {
  buildComprehensionMessages,
  normalizeAnswer,
  parseGeneratedQuestions,
  parseGradingResults,
} from "./prompts";
import { parseGeneratedExercises } from "./exercises";

describe("normalizeAnswer", () => {
  it("ignores case, punctuation and extra spaces", () => {
    expect(normalizeAnswer("  ¡Hola,  mundo! ")).toBe("hola mundo");
  });
});

describe("extractJson", () => {
  it("extracts a fenced JSON array", () => {
    const result = extractJson<{ ok: boolean }[]>(
      'Here you go:\n```json\n[{"ok": true}]\n```\nDone.'
    );
    expect(result).toEqual([{ ok: true }]);
  });

  it("returns null when there is no JSON", () => {
    expect(extractJson("no json here")).toBeNull();
  });
});

describe("parseGeneratedQuestions", () => {
  it("parses mixed question types and skips invalid items", () => {
    const raw = `\`\`\`json
[
  {"question":"¿Qué hace María?","type":"multiple-choice","options":["Lee un libro","Duerme","Corre"],"correctAnswer":"Lee un libro"},
  {"question":"¿Dónde ocurre?","type":"short-answer","correctAnswer":"En Madrid"},
  {"question":"","type":"short-answer"},
  {"question":"Bad MC","type":"multiple-choice","options":["only one"],"correctAnswer":"only one"}
]
\`\`\``;
    const questions = parseGeneratedQuestions(raw);
    expect(questions).toHaveLength(2);
    expect(questions[0].type).toBe("multiple-choice");
    expect(questions[0].options).toEqual(["Lee un libro", "Duerme", "Corre"]);
    expect(questions[0].correctAnswer).toBe("Lee un libro");
    expect(questions[1].type).toBe("short-answer");
    expect(questions[0].id).toBeTruthy();
  });
});

describe("parseGradingResults", () => {
  it("maps valid results and drops invalid indexes", () => {
    const raw =
      '[{"index":0,"correct":true,"feedback":"Great"},{"index":"x","correct":false,"feedback":""}]';
    expect(parseGradingResults(raw)).toEqual([
      { index: 0, correct: true, feedback: "Great" },
    ]);
  });
});

describe("parseGeneratedExercises", () => {
  it("parses exercises and falls back on unknown types", () => {
    const raw =
      '[{"type":"multiple-choice","prompt":"Pick one","options":["a","b"],"answer":"a","explanation":"Because"},{"type":"weird","prompt":"Fill","answer":"x"},{"prompt":"No answer"}]';
    const exercises = parseGeneratedExercises(raw);
    expect(exercises).toHaveLength(2);
    expect(exercises[0].type).toBe("multiple-choice");
    expect(exercises[0].options).toEqual(["a", "b"]);
    expect(exercises[1].type).toBe("multiple-choice");
    expect(exercises[1].options).toBeUndefined();
  });
});

describe("buildComprehensionMessages", () => {
  it("embeds the article text and question count", () => {
    const messages = buildComprehensionMessages(
      "es",
      "Título",
      "El texto del artículo.",
      5
    );
    expect(messages[0].role).toBe("system");
    expect(messages[1].content).toContain("El texto del artículo.");
    expect(messages[1].content).toContain("5 questions");
  });
});
