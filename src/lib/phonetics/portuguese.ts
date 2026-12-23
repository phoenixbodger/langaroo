import type { PhoneticsProvider } from "@/types";
import { buildWordRuns } from "./token";

/** Portuguese (Brazilian-flavoured) → IPA approximations */
function ipaPortuguese(word: string): string {
  const w = word.toLowerCase();
  let output = "";
  let i = 0;
  while (i < w.length) {
    const char = w[i];
    const next = w[i + 1];
    const next2 = w[i + 2];
    const two = w.slice(i, i + 2);

    if (two === "ão") {
      output += "ɐ̃w̃";
      i += 2;
      continue;
    }
    if (two === "õe") {
      output += "õj";
      i += 2;
      continue;
    }
    if (two === "lh") {
      output += "ʎ";
      i += 2;
      continue;
    }
    if (two === "nh") {
      output += "ɲ";
      i += 2;
      continue;
    }
    if (two === "ch") {
      output += "ʃ";
      i += 2;
      continue;
    }
    if (two === "rr") {
      output += "ʁ";
      i += 2;
      continue;
    }
    if (two === "ss") {
      output += "s";
      i += 2;
      continue;
    }
    if (two === "qu") {
      output += "k";
      i += 2;
      continue;
    }
    if (two === "gu" && (next2 === "e" || next2 === "i")) {
      output += "g";
      i += 2;
      continue;
    }

    switch (char) {
      case "a":
      case "á":
      case "à":
      case "â":
        output += "a";
        break;
      case "ã":
        output += "ɐ̃";
        break;
      case "e":
        output += i === w.length - 1 ? "i" : "e";
        break;
      case "é":
      case "ê":
        output += "e";
        break;
      case "i":
      case "í":
        output += "i";
        break;
      case "o":
        output += i === w.length - 1 ? "u" : "o";
        break;
      case "ó":
      case "ô":
        output += "o";
        break;
      case "õ":
        output += "õ";
        break;
      case "u":
      case "ú":
        output += "u";
        break;
      case "b":
        output += "b";
        break;
      case "c":
        output += next === "e" || next === "i" ? "s" : "k";
        break;
      case "ç":
        output += "s";
        break;
      case "d":
        output += "d";
        break;
      case "f":
        output += "f";
        break;
      case "g":
        output += next === "e" || next === "i" ? "ʒ" : "g";
        break;
      case "h":
        break;
      case "j":
        output += "ʒ";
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
        output += i === 0 || "nl".includes(w[i - 1] ?? "") ? "ʁ" : "ɾ";
        break;
      case "s":
        output += i > 0 && "aeiouáéíóú".includes(w[i - 1] ?? "") && "aeiouáéíóú".includes(next ?? "x")
          ? "z"
          : "s";
        break;
      case "t":
        output += "t";
        break;
      case "v":
        output += "v";
        break;
      case "x":
        output += "ʃ";
        break;
      case "z":
        output += "z";
        break;
      default:
        output += char;
    }
    i++;
  }
  return output;
}

export const portugueseProvider: PhoneticsProvider = {
  language: "pt",
  label: "IPA",
  granularity: "word",
  async convert(text) {
    return buildWordRuns("pt", text, ipaPortuguese);
  },
};
