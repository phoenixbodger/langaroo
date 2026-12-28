import { describe, expect, it } from "vitest";
import { extractJson } from "./client";
import {
  buildComprehensionMessages,
  buildTranslationMessages,
  normalizeAnswer,
  parseGeneratedQuestions,
  parseGradingResults,
  parseTranslationResponse,
} from "./prompts";
import { parseGeneratedExercises } from "./exercises";

describe("normalizeAnswer", () => {
  it("ignores case, punctuation and extra spaces", () => {
    expect(normalizeAnswer("  ¡Hola,  mundo! ")).toBe("hola mundo");
  });

  it("ignores full-width and CJK punctuation", () => {
    expect(normalizeAnswer("你好，世界。")).toBe("你好世界");
    expect(normalizeAnswer("Hola… mundo — ¿qué tal?")).toBe(
      "hola mundo qué tal"
    );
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
  it("parses exercises and drops unusable items", () => {
    const raw =
      '[{"type":"multiple-choice","prompt":"Pick one","options":["a","b"],"answer":"a","explanation":"Because"},{"type":"weird","prompt":"Fill","answer":"x"},{"prompt":"No answer"}]';
    const exercises = parseGeneratedExercises(raw);
    expect(exercises).toHaveLength(1);
    expect(exercises[0].type).toBe("multiple-choice");
    expect(exercises[0].options).toEqual(["a", "b"]);
    expect(exercises[0].explanation).toBe("Because");
  });

  it("falls back to multiple-choice for unknown types with usable options", () => {
    const raw = '[{"type":"weird","prompt":"Pick","options":["x","y"],"answer":"x"}]';
    const exercises = parseGeneratedExercises(raw);
    expect(exercises).toHaveLength(1);
    expect(exercises[0].type).toBe("multiple-choice");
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

describe("buildTranslationMessages", () => {
  it("embeds the sentences and target language", () => {
    const messages = buildTranslationMessages(
      "es",
      ["Hola mundo.", "¿Cómo estás?"],
      "English"
    );
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toContain("English");
    expect(messages[0].content).toContain("JSON array");
    expect(messages[1].content).toContain("Hola mundo.");
    expect(messages[1].content).toContain("¿Cómo estás?");
  });
});

describe("parseTranslationResponse", () => {
  it("parses a JSON array of the expected length", () => {
    expect(
      parseTranslationResponse('["Hello world.", "How are you?"]', 2)
    ).toEqual(["Hello world.", "How are you?"]);
  });

  it("accepts fenced JSON and trims whitespace", () => {
    expect(parseTranslationResponse('```json\n["  Hola  "]\n```', 1)).toEqual([
      "Hola",
    ]);
  });

  it("falls back to line-based output", () => {
    expect(parseTranslationResponse("1. Hola\n2. Adiós", 2)).toEqual([
      "Hola",
      "Adiós",
    ]);
  });

  it("accepts a translations wrapper object", () => {
    expect(
      parseTranslationResponse('{"translations": ["Hola", "Adiós"]}', 2)
    ).toEqual(["Hola", "Adiós"]);
  });

  it("returns null when the count does not match or there is no list", () => {
    expect(parseTranslationResponse('["only one"]', 2)).toBeNull();
    expect(parseTranslationResponse("nothing useful here", 2)).toBeNull();
  });
});
