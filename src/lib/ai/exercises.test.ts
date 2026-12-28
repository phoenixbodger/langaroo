import { describe, expect, it } from "vitest";
import {
  buildArticleGrammarMessages,
  buildExerciseGradingMessages,
  parseExerciseItems,
  parseGeneratedExercises,
  parseGeneratedGrammarReview,
  repairFillBlankPrompt,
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

  it("asks for blanked fill-blank prompts and accepted alternatives", () => {
    const [system] = buildArticleGrammarMessages("es", "Viaje", "Texto");
    expect(system.content).toContain('"alternatives"');
    expect(system.content).toContain("___");
    expect(system.content).toContain("NEVER appear in the prompt");
    expect(system.content).toContain("verbatim from");
  });
});

describe("repairFillBlankPrompt", () => {
  it("blanks out an answer the model left in the prompt", () => {
    expect(repairFillBlankPrompt("Ayer fui al mercado.", "fui")).toBe(
      "Ayer ___ al mercado."
    );
  });

  it("keeps a prompt that already has a blank", () => {
    expect(repairFillBlankPrompt("Ayer ___ al mercado.", "fui")).toBe(
      "Ayer ___ al mercado."
    );
  });

  it("matches whole words only, ignoring the instruction text", () => {
    expect(
      repairFillBlankPrompt("Complete with the article: le cheval mange.", "le")
    ).toBe("Complete with the article: ___ cheval mange.");
    expect(
      repairFillBlankPrompt("Complete the sentence: El confuido niño.", "fui")
    ).toBeNull();
  });

  it("blanks answers inside text written without spaces", () => {
    expect(repairFillBlankPrompt("今天天气很好。", "很好")).toBe("今天天气___。");
  });

  it("returns null when there is no blank and the answer is not in the prompt", () => {
    expect(repairFillBlankPrompt("Ayer fui al mercado.", "compré")).toBeNull();
    expect(repairFillBlankPrompt("Ayer fui al mercado.", "  ")).toBeNull();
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

describe("parseExerciseItems", () => {
  it("merges alternatives into the pipe-separated answer", () => {
    const exercises = parseExerciseItems([
      {
        type: "translate",
        prompt: "Translate into Spanish: I speak Spanish.",
        answer: "Hablo español",
        alternatives: [
          "Yo hablo español",
          "hablo español.",
          "Hablo español",
          "Escribo español",
        ],
      },
    ]);
    expect(exercises).toHaveLength(1);
    expect(exercises[0].answer).toBe(
      "Hablo español | Yo hablo español | Escribo español"
    );
  });

  it("keeps answers that already list alternatives", () => {
    const exercises = parseExerciseItems([
      {
        type: "translate",
        prompt: "Translate: I went.",
        answer: "Fui | Yo fui",
        alternatives: ["Fuí"],
      },
    ]);
    expect(exercises[0].answer).toBe("Fui | Yo fui | Fuí");
  });

  it("repairs or drops fill-blank exercises that give the answer away", () => {
    const exercises = parseExerciseItems([
      {
        type: "fill-blank",
        prompt: "Ayer fui al mercado.",
        answer: "fui",
        explanation: "Preterite of ir.",
      },
      { type: "fill-blank", prompt: "Ayer ___ al mercado.", answer: "fui" },
      { type: "fill-blank", prompt: "Completa la frase.", answer: "fui" },
    ]);
    expect(exercises.map((exercise) => exercise.prompt)).toEqual([
      "Ayer ___ al mercado.",
      "Ayer ___ al mercado.",
    ]);
    expect(exercises[0].explanation).toBe("Preterite of ir.");
    expect(exercises[0].answer).toBe("fui");
  });

  it("drops multiple-choice exercises with unusable options or a missing answer", () => {
    const exercises = parseExerciseItems([
      {
        type: "multiple-choice",
        prompt: "Pick the correct sentence",
        options: ["Fui al mercado.", "Voy al mercado.", "Iré al mercado."],
        answer: "Fui al mercado.",
      },
      {
        type: "multiple-choice",
        prompt: "Pick the correct sentence",
        options: ["Fui al mercado.", "Voy al mercado."],
        answer: "Fuiste al mercado.",
      },
      {
        type: "multiple-choice",
        prompt: "Pick the correct sentence",
        options: ["Fui al mercado."],
        answer: "Fui al mercado.",
      },
      { type: "multiple-choice", prompt: "Pick", answer: "fui" },
      { type: "multiple-choice", prompt: "Pick", options: [], answer: "fui" },
    ]);
    expect(exercises).toHaveLength(1);
    expect(exercises[0].options).toEqual([
      "Fui al mercado.",
      "Voy al mercado.",
      "Iré al mercado.",
    ]);
  });

  it("matches the multiple-choice answer ignoring case and punctuation", () => {
    const exercises = parseExerciseItems([
      {
        type: "multiple-choice",
        prompt: "Pick",
        options: ["Fui al mercado.", "Voy al mercado."],
        answer: "fui al mercado",
      },
    ]);
    expect(exercises).toHaveLength(1);
  });
});

describe("buildExerciseGradingMessages", () => {
  it("sends the accepted answers, rule and learner answer with lenient instructions", () => {
    const messages = buildExerciseGradingMessages(
      "es",
      [
        {
          prompt: "Translate into Spanish: I speak Spanish.",
          expected: "Hablo español | Yo hablo español",
          explanation: "hablar → yo hablo",
          answer: "Yo hablo español",
        },
      ],
      "English"
    );
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toContain("Spanish");
    expect(messages[0].content).toContain("English");
    expect(messages[0].content).toContain('"feedback"');
    expect(messages[0].content).toContain("grammatically correct");
    expect(messages[1].role).toBe("user");
    expect(JSON.parse(messages[1].content)).toEqual([
      {
        index: 0,
        exercise: "Translate into Spanish: I speak Spanish.",
        acceptedAnswers: ["Hablo español", "Yo hablo español"],
        rule: "hablar → yo hablo",
        studentAnswer: "Yo hablo español",
      },
    ]);
  });

  it("defaults to English feedback and an empty rule", () => {
    const messages = buildExerciseGradingMessages("fr", [
      {
        prompt: "Translate: I would like a coffee.",
        expected: "Je voudrais un café",
        answer: "Je veux un café",
      },
    ]);
    expect(messages[0].content).toContain("English");
    expect(JSON.parse(messages[1].content)[0].rule).toBe("");
  });
});

