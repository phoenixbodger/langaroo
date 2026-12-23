import type { PhoneticsProvider } from "@/types";
import { buildWordRuns, matchCase } from "./token";

/** Common modern Greek digraphs (romanization, ELOT-flavoured) */
const DIGRAPHS: Record<string, string> = {
  ου: "ou",
  αι: "e",
  ει: "i",
  οι: "i",
  υι: "i",
  αυ: "av",
  ευ: "ev",
  ηυ: "iv",
  μπ: "b",
  ντ: "d",
  γκ: "g",
  γγ: "ng",
  τσ: "ts",
  τζ: "tz",
};

const SINGLE: Record<string, string> = {
  α: "a",
  β: "v",
  γ: "g",
  δ: "d",
  ε: "e",
  ζ: "z",
  η: "i",
  θ: "th",
  ι: "i",
  κ: "k",
  λ: "l",
  μ: "m",
  ν: "n",
  ξ: "x",
  ο: "o",
  π: "p",
  ρ: "r",
  σ: "s",
  ς: "s",
  τ: "t",
  υ: "y",
  φ: "f",
  χ: "ch",
  ψ: "ps",
  ω: "o",
};

function transliterateGreek(word: string): string {
  // Strip accents and diaeresis so ά, ϊ, etc. map to their base letters
  const lower = word
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  let output = "";
  let i = 0;
  while (i < lower.length) {
    const pair = lower.slice(i, i + 2);
    if (DIGRAPHS[pair]) {
      output += DIGRAPHS[pair];
      i += 2;
      continue;
    }
    const char = lower[i];
    output += SINGLE[char] ?? char;
    i += 1;
  }
  return matchCase(word, output);
}

export const greekProvider: PhoneticsProvider = {
  language: "el",
  label: "Romanization",
  granularity: "word",
  async convert(text) {
    return buildWordRuns("el", text, transliterateGreek);
  },
};
