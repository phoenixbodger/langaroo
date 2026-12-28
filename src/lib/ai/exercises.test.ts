import { describe, expect, it } from "vitest";
import {
  buildArticleGrammarMessages,
  parseGeneratedExercises,
  parseGeneratedGrammarReview,
} from "./exercises";

describe("buildArticleGrammarMessages", () => {
  it("embeds the article, language, count and explanation language", () => {
    const messages = buildArticleGrammarMessages(
      "es",
      "El viaje",
      "Ayer fui al mercado y compré frutas.",
      6,
      "English"
    );
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toContain("Spanish");
    expect(messages[0].content).toContain("English");
    expect(messages[0].content).toContain('"exercises"');
    expect(messages[1].content).toContain("El viaje");
    expect(messages[1].content).toContain("6 exercises");
    expect(messages[1].content).toContain(
      "Ayer fui al mercado y compré frutas."
    );
  });
});

describe("parseGeneratedGrammarReview", () => {
  it("parses a fenced JSON object with summary, content and exercises", () => {
    const raw =
      "```json\n" +
      JSON.stringify({
        summary: " Preterite tense in the article. ",
        content: "## Preterite\n\n**fui** is the preterite of *ir*.",
        exercises: [
          {
            type: "multiple-choice",
            prompt: "Which form is the preterite of ir?",
            options: ["fui", "voy", "iré"],
            answer: "fui",
            explanation: "fui is the first person preterite.",
          },
          {
            type: "fill-blank",
            prompt: "Ayer ___ al mercado. (ir)",
            answer: "fui",
          },
          { prompt: "Missing answer" },
          "not an object",
        ],
      }) +
      "\n```";
    const review = parseGeneratedGrammarReview(raw);
    expect(review).not.toBeNull();
    expect(review?.summary).toBe("Preterite tense in the article.");
    expect(review?.content).toContain("## Preterite");
    expect(review?.exercises).toHaveLength(2);
    expect(review?.exercises[0].type).toBe("multiple-choice");
    expect(review?.exercises[0].options).toEqual(["fui", "voy", "iré"]);
    expect(review?.exercises[1].type).toBe("fill-blank");
    expect(review?.exercises[1].options).toBeUndefined();
  });

  it("accepts a bare array of exercises", () => {
    const raw =
      '[{"type":"translate","prompt":"Translate: I went.","answer":"Fui."}]';
    const review = parseGeneratedGrammarReview(raw);
    expect(review).toEqual({
      summary: "",
      content: "",
      exercises: [
        expect.objectContaining({
          type: "translate",
          prompt: "Translate: I went.",
          answer: "Fui.",
        }),
      ],
    });
  });

  it("returns null when there is no usable content or exercises", () => {
    expect(
      parseGeneratedGrammarReview('{"summary":"Nothing","content":"  "}')
    ).toBeNull();
    expect(parseGeneratedGrammarReview("sorry, no json here")).toBeNull();
    expect(parseGeneratedGrammarReview("[]")).toBeNull();
  });
});

describe("parseGeneratedExercises", () => {
  it("still parses a bare array of exercises", () => {
    const raw =
      '[{"type":"multiple-choice","prompt":"Pick one","options":["a","b"],"answer":"a"}]';
    const exercises = parseGeneratedExercises(raw);
    expect(exercises).toHaveLength(1);
    expect(exercises[0].answer).toBe("a");
  });
});
