import { describe, expect, it } from "vitest";
import {
  DEFAULT_SENTENCE_COUNT,
  buildSentenceMessages,
  findUnusedTerms,
  generateVocabularySentences,
  parseGeneratedSentences,
  sentenceKey,
  splitHighlightRuns,
  termAppearsInText,
  termsInText,
  type SentenceCompleter,
} from "./sentences";
import type { ChatCompletionMessage } from "./client";
import type { AISettings } from "@/types";

const SETTINGS: AISettings = {
  provider: "openrouter",
  baseUrl: "https://openrouter.ai/api/v1",
  apiKey: "",
  model: "test-model",
  temperature: 0.7,
};

const WORDS = [
  { term: "la llave", definition: "the key" },
  { term: "el viaje", definition: "the trip" },
  { term: "temprano", definition: "early" },
];

/** Fake model that answers with the given responses in order */
function responder(responses: string[]): {
  complete: SentenceCompleter;
  calls: ChatCompletionMessage[][];
} {
  const calls: ChatCompletionMessage[][] = [];
  const queue = [...responses];
  const complete: SentenceCompleter = async (messages) => {
    calls.push(messages);
    const next = queue.shift();
    if (next === undefined) throw new Error("No more responses");
    return next;
  };
  return { complete, calls };
}

function json(sentences: { text: string; translation?: string }[]): string {
  return JSON.stringify(sentences);
}

function abortError(): Error {
  return Object.assign(new Error("aborted"), { name: "AbortError" });
}

describe("buildSentenceMessages", () => {
  it("embeds the language, words, count and translation label", () => {
    const messages = buildSentenceMessages("es", WORDS, 5, "French");
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toContain("Spanish");
    expect(messages[0].content).toContain("French");
    expect(messages[0].content).toContain("EVERY word");
    expect(messages[1].content).toContain("Write 5 sentences");
    expect(messages[1].content).toContain("WORD LIST (3):");
    expect(messages[1].content).toContain("- la llave — the key");
    expect(messages[1].content).toContain("- el viaje — the trip");
    expect(messages[1].content).toContain("- temprano — early");
    expect(messages[1].content).not.toContain("DO NOT REPEAT");
  });

  it("lists existing sentences the model must not repeat", () => {
    const messages = buildSentenceMessages("es", WORDS, 4, "English", [
      "La llave del viaje.",
    ]);
    expect(messages[1].content).toContain("DO NOT REPEAT");
    expect(messages[1].content).toContain("- La llave del viaje.");
  });

  it("defaults to the standard batch size", () => {
    const messages = buildSentenceMessages("ja", [{ term: "猫" }]);
    expect(messages[1].content).toContain(
      `Write ${DEFAULT_SENTENCE_COUNT} sentences`
    );
    // Words without a definition are listed on their own
    expect(messages[1].content).toContain("- 猫");
    expect(messages[1].content).not.toContain("猫 —");
  });
});

describe("sentenceKey", () => {
  it("ignores case, accents, punctuation and extra whitespace", () => {
    expect(sentenceKey("  ¡Hola,   mundo! ")).toBe("hola mundo");
    expect(sentenceKey("El café está frío.")).toBe(sentenceKey("el cafe esta frio"));
  });
});

describe("parseGeneratedSentences", () => {
  it("parses fenced JSON arrays", () => {
    const raw =
      "```json\n" +
      json([
        {
          text: "Busco la llave temprano.",
          translation: "I look for the key early.",
        },
      ]) +
      "\n```";
    expect(parseGeneratedSentences(raw)).toEqual([
      {
        text: "Busco la llave temprano.",
        translation: "I look for the key early.",
      },
    ]);
  });

  it("accepts a sentences wrapper object", () => {
    const raw = JSON.stringify({
      sentences: [{ text: "El viaje empieza temprano.", translation: "" }],
    });
    expect(parseGeneratedSentences(raw)).toEqual([
      { text: "El viaje empieza temprano.", translation: undefined },
    ]);
  });

  it("skips invalid items and dedupes sentence text", () => {
    const raw = JSON.stringify([
      { text: "La llave.", translation: "The key." },
      { text: " la llave ", translation: "The key again." },
      { text: "", translation: "nothing" },
      { translation: "no text" },
      "not an object",
    ]);
    expect(parseGeneratedSentences(raw)).toEqual([
      { text: "La llave.", translation: "The key." },
    ]);
  });

  it("returns an empty list when there is no JSON", () => {
    expect(parseGeneratedSentences("sorry, no sentences")).toEqual([]);
  });
});

describe("termAppearsInText", () => {
  it("matches whole words only in spaced scripts", () => {
    expect(termAppearsInText("sol", "El sol brilla.")).toBe(true);
    expect(termAppearsInText("sol", "Solo un momento.")).toBe(false);
    expect(termAppearsInText("la llave", "Busco la llave.")).toBe(true);
    expect(termAppearsInText("la llave", "Busco las llaves.")).toBe(false);
  });

  it("ignores case and accents", () => {
    expect(termAppearsInText("cafe", "El café está frío.")).toBe(true);
    expect(termAppearsInText("CAMINO", "Voy por el camino.")).toBe(true);
    expect(termAppearsInText("café", "Tomo un cafe.")).toBe(true);
  });

  it("matches as a substring in scripts written without spaces", () => {
    expect(termAppearsInText("很好", "今天天气很好。")).toBe(true);
    expect(termAppearsInText("猫", "私は猫が好きです。")).toBe(true);
    expect(termAppearsInText("고양이", "고양이가 좋아요.")).toBe(true);
  });

  it("accepts the head word of a phrase in another form", () => {
    expect(termAppearsInText("el viaje", "La llave del viaje.")).toBe(true);
    expect(termAppearsInText("la llave", "Busco las llaves.")).toBe(false);
    // Short heads are not distinctive enough to match on their own
    expect(termAppearsInText("tener que", "Tengo que estudiar.")).toBe(false);
    expect(termAppearsInText("por favor", "Voy por la calle.")).toBe(false);
  });

  it("escapes regular expression characters and ignores blank input", () => {
    expect(termAppearsInText("c++", "Programo en c++.")).toBe(true);
    expect(termAppearsInText("c++", "Programo en cxx.")).toBe(false);
    expect(termAppearsInText("", "El sol brilla.")).toBe(false);
    expect(termAppearsInText("sol", "")).toBe(false);
  });
});

describe("findUnusedTerms and termsInText", () => {
  it("reports the words no sentence contains", () => {
    const texts = ["La llave del viaje.", "Llego temprano."];
    expect(findUnusedTerms(["la llave", "el viaje", "temprano", "la playa"], texts)).toEqual(
      ["la playa"]
    );
    expect(termsInText(["la llave", "el viaje", "temprano"], "La llave del viaje.")).toEqual([
      "la llave",
      "el viaje",
    ]);
  });

  it("returns every word when there are no sentences", () => {
    expect(findUnusedTerms(["uno", "dos"], [])).toEqual(["uno", "dos"]);
  });
});

describe("splitHighlightRuns", () => {
  it("marks list words and keeps the original casing", () => {
    expect(splitHighlightRuns("La Llave está aquí.", ["la llave"])).toEqual([
      { text: "La Llave", isTerm: true },
      { text: " está aquí.", isTerm: false },
    ]);
  });

  it("prefers the longest overlapping word", () => {
    expect(
      splitHighlightRuns("Buenos días a todos.", ["días", "buenos días"])
    ).toEqual([
      { text: "Buenos días", isTerm: true },
      { text: " a todos.", isTerm: false },
    ]);
  });

  it("does not highlight partial words", () => {
    expect(splitHighlightRuns("Solo hay un sol.", ["sol"])).toEqual([
      { text: "Solo hay un ", isTerm: false },
      { text: "sol", isTerm: true },
      { text: ".", isTerm: false },
    ]);
  });

  it("highlights several words in one sentence", () => {
    expect(
      splitHighlightRuns("Today 猫 and 犬 play.", ["猫", "犬"])
    ).toEqual([
      { text: "Today ", isTerm: false },
      { text: "猫", isTerm: true },
      { text: " and ", isTerm: false },
      { text: "犬", isTerm: true },
      { text: " play.", isTerm: false },
    ]);
  });

  it("highlights the head word when the phrase changed form", () => {
    expect(
      splitHighlightRuns("La llave del viaje.", ["la llave", "el viaje"])
    ).toEqual([
      { text: "La llave", isTerm: true },
      { text: " del ", isTerm: false },
      { text: "viaje", isTerm: true },
      { text: ".", isTerm: false },
    ]);
  });

  it("returns the sentence unchanged when nothing matches", () => {
    expect(splitHighlightRuns("Una frase.", [])).toEqual([
      { text: "Una frase.", isTerm: false },
    ]);
    expect(splitHighlightRuns("Una frase.", ["playa"])).toEqual([
      { text: "Una frase.", isTerm: false },
    ]);
    expect(splitHighlightRuns("", ["playa"])).toEqual([]);
  });
});


describe("generateVocabularySentences", () => {
  it("returns sentences that cover every word from a single request", async () => {
    const { complete, calls } = responder([
      json([
        {
          text: "Busco la llave temprano.",
          translation: "I look for the key early.",
        },
        {
          text: "El viaje empieza temprano.",
          translation: "The trip starts early.",
        },
      ]),
    ]);
    const result = await generateVocabularySentences({
      settings: SETTINGS,
      language: "es",
      words: WORDS,
      complete,
    });
    expect(calls).toHaveLength(1);
    expect(result.missing).toEqual([]);
    expect(result.sentences).toEqual([
      {
        text: "Busco la llave temprano.",
        translation: "I look for the key early.",
      },
      {
        text: "El viaje empieza temprano.",
        translation: "The trip starts early.",
      },
    ]);
  });

  it("asks again for the words the model left out", async () => {
    const { complete, calls } = responder([
      json([{ text: "La llave del viaje.", translation: "The key to the trip." }]),
      json([{ text: "Llego temprano.", translation: "I arrive early." }]),
    ]);
    const result = await generateVocabularySentences({
      settings: SETTINGS,
      language: "es",
      words: WORDS,
      complete,
    });
    expect(calls).toHaveLength(2);
    expect(calls[1][1].content).toContain("WORD LIST (1):");
    expect(calls[1][1].content).toContain("- temprano — early");
    expect(calls[1][1].content).not.toContain("- la llave");
    expect(calls[1][1].content).toContain("Write 2 sentences");
    expect(result.missing).toEqual([]);
    expect(result.sentences.map((sentence) => sentence.text)).toEqual([
      "La llave del viaje.",
      "Llego temprano.",
    ]);
  });

  it("drops sentences that repeat existing ones", async () => {
    const { complete, calls } = responder([
      json([
        { text: "La llave del viaje.", translation: "dup" },
        { text: "la llave del viaje", translation: "dup again" },
        { text: "El viaje empieza temprano.", translation: "new" },
      ]),
    ]);
    const result = await generateVocabularySentences({
      settings: SETTINGS,
      language: "es",
      words: WORDS,
      existingTexts: ["La llave del viaje."],
      complete,
    });
    expect(calls).toHaveLength(1);
    expect(result.sentences.map((sentence) => sentence.text)).toEqual([
      "El viaje empieza temprano.",
    ]);
    expect(result.missing).toEqual([]);
  });

  it("keeps the sentences it has when a follow-up request fails", async () => {
    const { complete } = responder([
      json([{ text: "Busco la llave temprano.", translation: "ok" }]),
    ]);
    const result = await generateVocabularySentences({
      settings: SETTINGS,
      language: "es",
      words: WORDS,
      complete,
    });
    expect(result.sentences.map((sentence) => sentence.text)).toEqual([
      "Busco la llave temprano.",
    ]);
    expect(result.missing).toEqual(["el viaje"]);
  });

  it("reports words that are still missing after the follow-up passes", async () => {
    const { complete, calls } = responder([
      json([{ text: "Busco la llave." }]),
      json([{ text: "Busco la llave otra vez." }]),
      json([{ text: "Sigo con la llave." }]),
    ]);
    const result = await generateVocabularySentences({
      settings: SETTINGS,
      language: "es",
      words: WORDS,
      complete,
    });
    expect(calls).toHaveLength(3);
    expect(result.missing).toEqual(["el viaje", "temprano"]);
    expect(result.sentences).toHaveLength(3);
  });

  it("passes the batch size and translation label to the model", async () => {
    const { complete, calls } = responder([
      json([{ text: "Busco la llave del viaje temprano." }]),
    ]);
    await generateVocabularySentences({
      settings: SETTINGS,
      language: "es",
      words: WORDS,
      count: 5,
      translationLabel: "French",
      complete,
    });
    expect(calls[0][0].content).toContain("French");
    expect(calls[0][1].content).toContain("Write 5 sentences");
  });

  it("throws when the model returns no usable sentences", async () => {
    const { complete } = responder(["no json here", "still nothing", "nope"]);
    await expect(
      generateVocabularySentences({
        settings: SETTINGS,
        language: "es",
        words: WORDS,
        complete,
      })
    ).rejects.toThrow(/did not return new usable sentences/i);
  });

  it("propagates aborts from any request", async () => {
    const first = responder([json([{ text: "Busco la llave." }])]);
    let calls = 0;
    const complete: SentenceCompleter = async (messages) => {
      calls++;
      if (calls === 1) return first.complete(messages);
      throw abortError();
    };
    await expect(
      generateVocabularySentences({
        settings: SETTINGS,
        language: "es",
        words: WORDS,
        complete,
      })
    ).rejects.toThrow(/aborted/);

    await expect(
      generateVocabularySentences({
        settings: SETTINGS,
        language: "es",
        words: WORDS,
        complete: async () => {
          throw abortError();
        },
      })
    ).rejects.toThrow(/aborted/);
  });

  it("does not call the model when the list has no words", async () => {
    const { complete, calls } = responder([]);
    const result = await generateVocabularySentences({
      settings: SETTINGS,
      language: "es",
      words: [],
      complete,
    });
    expect(calls).toHaveLength(0);
    expect(result).toEqual({ sentences: [], missing: [] });
  });
});

