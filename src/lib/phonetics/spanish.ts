import type { PhoneticsProvider } from "@/types";
import { buildWordRuns } from "./token";

/** Spanish → IPA approximations (Castilian: c/z → θ) */
function ipaSpanish(word: string): string {
  const w = word.toLowerCase();
  let output = "";
  for (let i = 0; i < w.length; i++) {
    const char = w[i];
    const next = w[i + 1];
    const prev = w[i - 1] ?? "";
    switch (char) {
      case "a":
      case "á":
        output += "a";
        break;
      case "e":
      case "é":
        output += "e";
        break;
      case "i":
      case "í":
        output += "i";
        break;
      case "o":
      case "ó":
        output += "o";
        break;
      case "u":
      case "ú":
        output += "u";
        break;
      case "ü":
        output += "w";
        break;
      case "b":
      case "v":
        output += "b";
        break;
      case "c":
        if (next === "h") {
          output += "tʃ";
          i++;
        } else if (next === "e" || next === "i") {
          output += "θ";
        } else {
          output += "k";
        }
        break;
      case "d":
        output += "d";
        break;
      case "f":
        output += "f";
        break;
      case "g":
        if (next === "u" && (w[i + 2] === "e" || w[i + 2] === "i")) {
          // gue/gui: the u is silent
          output += "g";
          i++;
        } else if (next === "u" && w[i + 2] !== undefined && "aeoáéó".includes(w[i + 2])) {
          // gua/guo: the u is a glide (lenguaje → lengwaxe)
          output += "gw";
          i++;
        } else if (next === "e" || next === "i") {
          output += "x";
        } else {
          output += "g";
        }
        break;
      case "h":
        break;
      case "j":
        output += "x";
        break;
      case "k":
        output += "k";
        break;
      case "l":
        if (next === "l") {
          output += "ʝ";
          i++;
        } else {
          output += "l";
        }
        break;
      case "m":
        output += "m";
        break;
      case "n":
        output += "n";
        break;
      case "ñ":
        output += "ɲ";
        break;
      case "p":
        output += "p";
        break;
      case "q":
        output += "k";
        if (next === "u") i++;
        break;
      case "r":
        if (next === "r") {
          output += "r";
          i++;
        } else if (i === 0 || prev === "n" || prev === "l" || prev === "s") {
          output += "r";
        } else {
          output += "ɾ";
        }
        break;
      case "s":
        output += "s";
        break;
      case "t":
        output += "t";
        break;
      case "w":
        output += "w";
        break;
      case "x":
        output += "ks";
        break;
      case "y":
        output += i === w.length - 1 ? "i" : "ʝ";
        break;
      case "z":
        output += "θ";
        break;
      default:
        output += char;
    }
  }
  return output;
}

export const spanishProvider: PhoneticsProvider = {
  language: "es",
  label: "IPA",
  granularity: "word",
  async convert(text) {
    return buildWordRuns("es", text, ipaSpanish);
  },
};
