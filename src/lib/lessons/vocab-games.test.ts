import { describe, expect, it, vi } from "vitest";
import { convertChineseScript, loadChineseConverter } from "@/lib/chinese";
import { translationTargetTtsLang } from "@/lib/constants";
import type {
  AISettings,
  LanguageCode,
  VocabularySentence,
  VocabularyWord,
} from "@/types";
import {
  buildListenWriteQuestion,
  buildMultipleChoice,
  buildTranslateQuestion,
  DEFAULT_DEFINITION_TTS_LANG,
  definitionMatches,
  definitionSenses,
  gradeVocabAnswer,
  matchesVocabAnswer,
  parseGameCount,
  pickRound,
  resolveListenWriteDirection,
  resolveTranslateDirection,
  shuffle,
  type Rng,
  type VocabGradeCompleter,
} from "./vocab-games";

const SETTINGS: AISettings = {
  provider: "openrouter",
  baseUrl: "https://openrouter.ai/api/v1",
  apiKey: "",
  model: "test-model",
  temperature: 0.7,
};

/** Deterministic random source so shuffles and mixes are reproducible */
function seededRng(seed = 1): Rng {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function makeWord(
  term: string,
  definition: string,
  language: LanguageCode = "es"
): VocabularyWord {
  return {
    id: `${language}:${term}`,
    listId: "list-1",
    language,
    term,
    definition,
    tags: [],
    srs: { due: 0, interval: 0, easeFactor: 2.5, repetitions: 0, lapses: 0 },
    createdAt: 0,
    updatedAt: 0,
  };
}

function makeSentence(
  text: string,
  translation: string,
  language: LanguageCode = "es"
): VocabularySentence {
  return {
    id: text,
    listId: "list-1",
    language,
    text,
    translation,
    terms: [],
    createdAt: 0,
    updatedAt: 0,
  };
}

describe("shuffle and pickRound", () => {
  it("returns a shuffled copy without mutating the input", () => {
    const items = [1, 2, 3, 4, 5];
    const result = shuffle(items, seededRng(42));
    expect(result).not.toBe(items);
    expect(items).toEqual([1, 2, 3, 4, 5]);
    expect(result.slice().sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it("is reproducible with a seeded rng", () => {
    expect(shuffle([1, 2, 3, 4, 5], seededRng(7))).toEqual(
      shuffle([1, 2, 3, 4, 5], seededRng(7))
    );
  });

  it("takes the requested number of items or all of them", () => {
    const items = ["a", "b", "c", "d"];
    const picked = pickRound(items, 2, seededRng(3));
    expect(picked).toHaveLength(2);
    expect(picked.every((item) => items.includes(item))).toBe(true);
    expect(pickRound(items, "all", seededRng(3))).toHaveLength(4);
    expect(pickRound(items, 50, seededRng(3))).toHaveLength(4);
  });

  it("parses the select values", () => {
    expect(parseGameCount("all")).toBe("all");
    expect(parseGameCount("20")).toBe(20);
  });
});

describe("buildListenWriteQuestion", () => {
  it("plays the word and expects the definition", () => {
    const word = makeWord("la llave", "the key");
    const question = buildListenWriteQuestion(word, "word-to-definition");
    expect(question.direction).toBe("word-to-definition");
    expect(question.kind).toBe("definition");
    expect(question.instruction).toContain("write the definition");
    expect(question.audioText).toBe("la llave");
    expect(question.audioLang).toBe("es-ES");
    expect(question.expected).toBe("the key");
  });

  it("plays the definition and expects the word", () => {
    const word = makeWord("la llave", "the key");
    const question = buildListenWriteQuestion(word, "definition-to-word", {
      definitionLang: "fr-FR",
    });
    expect(question.direction).toBe("definition-to-word");
    expect(question.kind).toBe("term");
    expect(question.instruction).toContain("write the word");
    expect(question.audioText).toBe("the key");
    expect(question.audioLang).toBe("fr-FR");
    expect(question.expected).toBe("la llave");
  });

  it("defaults the definition audio language to English", () => {
    const question = buildListenWriteQuestion(
      makeWord("la llave", "the key"),
      "definition-to-word"
    );
    expect(question.audioLang).toBe(DEFAULT_DEFINITION_TTS_LANG);
  });

  it("resolves mixed directions from the rng", () => {
    expect(resolveListenWriteDirection("mixed", () => 0.1)).toBe(
      "word-to-definition"
    );
    expect(resolveListenWriteDirection("mixed", () => 0.9)).toBe(
      "definition-to-word"
    );
    expect(resolveListenWriteDirection("definition-to-word", () => 0.1)).toBe(
      "definition-to-word"
    );
  });

  it("converts the played word for the display script", async () => {
    await loadChineseConverter("traditional");
    const convert = (text: string) =>
      convertChineseScript(text, "traditional");
    const question = buildListenWriteQuestion(
      makeWord("我学中文", "I study Chinese", "zh"),
      "word-to-definition",
      { convert }
    );
    expect(question.audioText).toBe("我學中文");
    expect(question.audioLang).toBe("zh-CN");
    // The stored answer stays as written; checking converts both sides
    expect(question.expected).toBe("I study Chinese");
  });
});

describe("buildMultipleChoice", () => {
  const pool = ["the key", "the trip", "early", "the house"];

  it("returns the correct answer among unique shuffled options", () => {
    const choice = buildMultipleChoice("the key", pool, 4, seededRng(5));
    expect(choice).not.toBeNull();
    expect(choice!.options).toHaveLength(4);
    expect(choice!.options[choice!.correctIndex]).toBe("the key");
    expect(new Set(choice!.options).size).toBe(4);
  });

  it("skips distractors equal to the correct answer", () => {
    const choice = buildMultipleChoice("The key.", ["the key", "early"], 4);
    expect(choice!.options).toHaveLength(2);
    expect(choice!.options[choice!.correctIndex]).toBe("The key.");
  });

  it("degrades to two options when only one distractor exists", () => {
    const choice = buildMultipleChoice("la llave", ["el viaje"], 4);
    expect(choice!.options).toHaveLength(2);
    expect(choice!.options[choice!.correctIndex]).toBe("la llave");
  });

  it("returns null when there is nothing to choose from", () => {
    expect(buildMultipleChoice("la llave", [])).toBeNull();
    expect(buildMultipleChoice("la llave", ["LA LLAVE", "  "])).toBeNull();
    expect(buildMultipleChoice("  ", ["el viaje"])).toBeNull();
  });
});

describe("definitionSenses", () => {
  it("splits a definition into its accepted senses", () => {
    expect(definitionSenses("to run; to go fast")).toEqual([
      "to run",
      "to go fast",
    ]);
    expect(definitionSenses("key | opener / wrench")).toEqual([
      "key",
      "opener",
      "wrench",
    ]);
    expect(definitionSenses("  ")).toEqual([]);
  });
});

describe("definitionMatches", () => {
  it("ignores case, punctuation and extra spaces", () => {
    expect(definitionMatches("  The Key. ", "the key")).toBe(true);
    expect(definitionMatches("a key", "the key")).toBe(true);
    expect(definitionMatches("door", "the key")).toBe(false);
  });

  it("accepts any sense of a multi-sense definition", () => {
    expect(definitionMatches("to go fast", "to run; to go fast")).toBe(true);
    expect(definitionMatches("quick", "fast / quick")).toBe(true);
  });

  it("accepts meaningful parts of the definition as whole words", () => {
    expect(definitionMatches("key", "a key")).toBe(true);
    expect(definitionMatches("a key that opens locks", "key")).toBe(true);
    expect(definitionMatches("keys", "a key")).toBe(false);
  });

  it("does not accept stopwords on their own", () => {
    expect(definitionMatches("a", "a key")).toBe(false);
    expect(definitionMatches("the", "the key")).toBe(false);
    expect(definitionMatches("", "the key")).toBe(false);
  });

  it("accepts either Chinese script when converting", async () => {
    await loadChineseConverter("traditional");
    const convert = (text: string) =>
      convertChineseScript(text, "traditional");
    expect(definitionMatches("我學中文", "我学中文", convert)).toBe(true);
  });
});

describe("matchesVocabAnswer", () => {
  it("accepts pipe-separated alternatives for words", () => {
    expect(
      matchesVocabAnswer("我学习中文", "我学中文 | 我学习中文", "term")
    ).toBe(true);
    expect(matchesVocabAnswer("我学习中文", "我学中文", "term")).toBe(false);
  });

  it("matches translations ignoring case and punctuation", () => {
    expect(matchesVocabAnswer("Hola, mundo!", "hola mundo", "translation")).toBe(
      true
    );
    expect(matchesVocabAnswer("Adiós", "hola mundo", "translation")).toBe(false);
  });

  it("delegates definitions to the definition matcher", () => {
    expect(matchesVocabAnswer("key", "a key", "definition")).toBe(true);
    expect(matchesVocabAnswer("door", "a key", "definition")).toBe(false);
  });
});

describe("gradeVocabAnswer", () => {
  function responder(raw: string): {
    complete: VocabGradeCompleter;
    calls: { question: string; expected: string; answer: string }[];
  } {
    const calls: { question: string; expected: string; answer: string }[] = [];
    const complete: VocabGradeCompleter = async (messages) => {
      const items = JSON.parse(messages[1].content) as {
        question: string;
        expected: string;
        studentAnswer: string;
      }[];
      calls.push({
        question: items[0].question,
        expected: items[0].expected,
        answer: items[0].studentAnswer,
      });
      return raw;
    };
    return { complete, calls };
  }

  it("accepts a local match without calling the AI", async () => {
    const spy = vi.fn();
    const result = await gradeVocabAnswer({
      settings: SETTINGS,
      language: "es",
      question: "What does “la llave” mean?",
      expected: "the key",
      answer: "the key",
      kind: "definition",
      complete: spy,
    });
    expect(result).toEqual({ correct: true, usedAI: false });
    expect(spy).not.toHaveBeenCalled();
  });

  it("uses the lenient AI grader when the local check misses", async () => {
    const { complete, calls } = responder(
      JSON.stringify([{ index: 0, correct: true, feedback: "Same meaning." }])
    );
    const result = await gradeVocabAnswer({
      settings: SETTINGS,
      language: "es",
      question: "What does “la llave” mean?",
      expected: "the key",
      answer: "something to open a lock",
      kind: "definition",
      complete,
    });
    expect(result).toEqual({
      correct: true,
      feedback: "Same meaning.",
      usedAI: true,
    });
    expect(calls[0]).toEqual({
      question: "What does “la llave” mean?",
      expected: "the key",
      answer: "something to open a lock",
    });
  });

  it("reports an AI rejection with its feedback", async () => {
    const { complete } = responder(
      JSON.stringify([{ index: 0, correct: false, feedback: "Wrong word." }])
    );
    const result = await gradeVocabAnswer({
      settings: SETTINGS,
      language: "es",
      question: "Which word means “the key”?",
      expected: "la llave",
      answer: "el viaje",
      kind: "term",
      complete,
    });
    expect(result).toEqual({
      correct: false,
      feedback: "Wrong word.",
      usedAI: true,
    });
  });

  it("falls back to the local verdict when AI grading fails", async () => {
    const failing: VocabGradeCompleter = async () => {
      throw new Error("network down");
    };
    const result = await gradeVocabAnswer({
      settings: SETTINGS,
      language: "es",
      question: "Which word means “the key”?",
      expected: "la llave",
      answer: "el viaje",
      kind: "term",
      complete: failing,
    });
    expect(result).toEqual({ correct: false, usedAI: false });
  });

  it("does not call the AI when none is configured", async () => {
    const result = await gradeVocabAnswer({
      settings: { ...SETTINGS, baseUrl: "" },
      language: "es",
      question: "What does “la llave” mean?",
      expected: "the key",
      answer: "door",
      kind: "definition",
    });
    expect(result).toEqual({ correct: false, usedAI: false });
  });

  it("converts Chinese answers before sending them to the grader", async () => {
    await loadChineseConverter("traditional");
    const convert = (text: string) =>
      convertChineseScript(text, "traditional");
    const { complete, calls } = responder(
      JSON.stringify([{ index: 0, correct: false, feedback: "Not this." }])
    );
    await gradeVocabAnswer({
      settings: SETTINGS,
      language: "zh",
      question: "Which word means “I study Chinese”?",
      expected: "我学中文",
      answer: "学习中文",
      kind: "term",
      convert,
      complete,
    });
    expect(calls[0].expected).toBe("我學中文");
    expect(calls[0].answer).toBe("學習中文");
  });
});

describe("buildTranslateQuestion", () => {
  const sentence = makeSentence(
    "La llave del viaje.",
    "The key of the trip.",
    "es"
  );

  it("shows the target sentence and expects the translation", () => {
    const question = buildTranslateQuestion(sentence, "target-to-translation", {
      translationLabel: "French",
    });
    expect(question.direction).toBe("target-to-translation");
    expect(question.prompt).toBe("La llave del viaje.");
    expect(question.instruction).toBe("Translate this sentence into French");
    expect(question.expected).toBe("The key of the trip.");
    expect(question.canListen).toBe(true);
  });

  it("shows the translation and expects the target sentence", () => {
    const question = buildTranslateQuestion(
      sentence,
      "translation-to-target",
      { languageName: "Spanish", translationLabel: "English" }
    );
    expect(question.direction).toBe("translation-to-target");
    expect(question.prompt).toBe("The key of the trip.");
    expect(question.instruction).toBe("Write this sentence in Spanish");
    expect(question.expected).toBe("La llave del viaje.");
    expect(question.canListen).toBe(false);
  });

  it("falls back to the sentence language name", () => {
    const question = buildTranslateQuestion(sentence, "translation-to-target");
    expect(question.instruction).toBe("Write this sentence in Spanish");
  });

  it("resolves mixed directions from the rng", () => {
    expect(resolveTranslateDirection("mixed", () => 0.1)).toBe(
      "target-to-translation"
    );
    expect(resolveTranslateDirection("mixed", () => 0.6)).toBe(
      "translation-to-target"
    );
    expect(
      resolveTranslateDirection("translation-to-target", () => 0.1)
    ).toBe("translation-to-target");
  });

  it("converts the prompt sentence for the display script", async () => {
    await loadChineseConverter("traditional");
    const convert = (text: string) =>
      convertChineseScript(text, "traditional");
    const zh = makeSentence("我学中文。", "I study Chinese.", "zh");
    const question = buildTranslateQuestion(zh, "target-to-translation", {
      convert,
    });
    expect(question.prompt).toBe("我學中文。");
    expect(question.expected).toBe("I study Chinese.");
  });
});

describe("translationTargetTtsLang", () => {
  it("maps English and the supported languages to BCP-47 tags", () => {
    expect(translationTargetTtsLang("en")).toBe("en-US");
    expect(translationTargetTtsLang("es")).toBe("es-ES");
    expect(translationTargetTtsLang("zh")).toBe("zh-CN");
  });

  it("passes unknown codes through", () => {
    expect(translationTargetTtsLang("xx")).toBe("xx");
  });
});
