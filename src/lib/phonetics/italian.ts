import type { PhoneticsProvider } from "@/types";
import { buildWordRuns } from "./token";

/** Italian → IPA approximations */
function ipaItalian(word: string): string {
  const w = word.toLowerCase();
  let output = "";
  let i = 0;
  while (i < w.length) {
    const char = w[i];
    const next = w[i + 1];
    const next2 = w[i + 2];

    if (char === "g" && next === "l" && next2 === "i") {
      output += "ʎ";
      i += 3;
      continue;
    }
    if (char === "g" && next === "n") {
      output += "ɲ";
      i += 2;
      continue;
    }
    if (
      (char === "c" || char === "g") &&
      next === "h" &&
      next2 === "i" &&
      "aeiou".includes(w[i + 3] ?? "x")
    ) {
      // chi/che + vowel: the i is a glide (chiave → kjave)
      output += char === "c" ? "kj" : "gj";
      i += 3;
      continue;
    }
    if (char === "c" && next === "h") {
      output += "k";
      i += 2;
      continue;
    }
    if (char === "g" && next === "h") {
      output += "g";
      i += 2;
      continue;
    }
    if (char === "s" && next === "c" && (next2 === "e" || next2 === "i")) {
      output += "ʃ";
      i += 2;
      continue;
    }
    if (char === "q" && next === "u") {
      output += "kw";
      i += 2;
      continue;
    }
    if (char === "g" && next === "u" && (next2 === "e" || next2 === "i")) {
      output += "g";
      i += 2;
      continue;
    }

    switch (char) {
      case "a":
      case "à":
        output += "a";
        break;
      case "e":
      case "é":
        output += "e";
        break;
      case "è":
        output += "ɛ";
        break;
      case "i":
      case "ì":
      case "í":
        output += "i";
        break;
      case "o":
      case "ó":
        output += "o";
        break;
      case "ò":
        output += "ɔ";
        break;
      case "u":
      case "ù":
      case "ú":
        output += "u";
        break;
      case "b":
        output += "b";
        break;
      case "c":
        output += next === "e" || next === "i" ? "tʃ" : "k";
        break;
      case "d":
        output += "d";
        break;
      case "f":
        output += "f";
        break;
      case "g":
        output += next === "e" || next === "i" ? "dʒ" : "g";
        break;
      case "h":
        break;
      case "j":
        output += "i";
        break;
      case "k":
        output += "k";
        break;
      case "l":
        output += "l";
        break;
      case "m":
        output += "m";
        break;
      case "n":
        output += "n";
        break;
      case "p":
        output += "p";
        break;
      case "r":
        output += "r";
        break;
      case "s":
        output += "s";
        break;
      case "t":
        output += "t";
        break;
      case "v":
        output += "v";
        break;
      case "w":
        output += "w";
        break;
      case "x":
        output += "ks";
        break;
      case "y":
        output += "i";
        break;
      case "z":
        output += "ts";
        break;
      default:
        output += char;
    }
    i++;
  }
  return output;
}

export const italianProvider: PhoneticsProvider = {
  language: "it",
  label: "IPA",
  granularity: "word",
  async convert(text) {
    return buildWordRuns("it", text, ipaItalian);
  },
};
