import { describe, expect, it } from "vitest";
import type { QuizQuestion } from "@/types";
import { buildQuizLines, collectQuizLines } from "./quiz-lines";

const identity = (text: string) => text;

const question: QuizQuestion = {
  id: "q1",
  type: "multiple-choice",
  question: "¿Qué hace María?",
  options: ["Lee un libro", "Duerme"],
  correctAnswer: "Lee un libro",
  feedback: "Correct, she reads.",
};

describe("buildQuizLines", () => {
  it("lists the question first, then each option in order", () => {
    const lines = buildQuizLines(question, identity);
    expect(lines.map((line) => line.key)).toEqual([
      "question",
      "option:0",
      "option:1",
    ]);
    expect(lines.map((line) => line.text)).toEqual([
      "¿Qué hace María?",
      "Lee un libro",
      "Duerme",
    ]);
  });

  it("adds the expected answer and feedback only when asked", () => {
    const graded = buildQuizLines(question, identity, {
      includeAnswer: true,
      includeFeedback: true,
    });
    expect(graded.map((line) => line.kind)).toEqual([
      "question",
      "option",
      "option",
      "answer",
      "feedback",
    ]);
    const ungraded = buildQuizLines(question, identity, {
      includeAnswer: false,
      includeFeedback: true,
    });
    expect(ungraded.map((line) => line.key)).toEqual([
      "question",
      "option:0",
      "option:1",
      "feedback",
    ]);
  });

  it("applies the display converter to every line", () => {
    const zh: QuizQuestion = {
      id: "q2",
      type: "short-answer",
      question: "我学中文。",
      correctAnswer: "我学中文",
      feedback: "我学中文很好",
    };
    const convert = (text: string) => text.replace(/学/g, "學");
    const lines = buildQuizLines(zh, convert, {
      includeAnswer: true,
      includeFeedback: true,
    });
    expect(lines.map((line) => line.text)).toEqual([
      "我學中文。",
      "我學中文",
      "我學中文很好",
    ]);
  });

  it("skips blank lines and missing answers", () => {
    const empty: QuizQuestion = {
      id: "q3",
      type: "short-answer",
      question: "  ",
      feedback: " ",
    };
    expect(
      buildQuizLines(empty, identity, {
        includeAnswer: true,
        includeFeedback: true,
      })
    ).toEqual([]);
  });
});

describe("collectQuizLines", () => {
  it("collects only requested questions with quiz-unique ids", () => {
    const other: QuizQuestion = {
      id: "q2",
      type: "short-answer",
      question: "¿Dónde?",
      correctAnswer: "En Madrid",
    };
    const lines = collectQuizLines(
      [question, other],
      (id) => id === "q2",
      identity
    );
    expect(lines).toEqual([
      {
        id: "q2:question",
        questionId: "q2",
        kind: "question",
        key: "question",
        text: "¿Dónde?",
      },
    ]);
  });

  it("returns nothing when no question is requested", () => {
    expect(collectQuizLines([question], () => false, identity)).toEqual([]);
  });
});
