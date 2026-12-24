import { describe, expect, it } from "vitest";
import { convertToPhonetics } from "./index";
import type { LanguageCode } from "@/types";

async function wordPhonetic(
  language: LanguageCode,
  sentence: string,
  word: string
): Promise<string | undefined> {
  const result = await convertToPhonetics(language, sentence);
  return result.runs.find((run) => run.text === word)?.phonetic;
}

const EXPECTED_WORD_CASES: Array<{
  language: LanguageCode;
  sentence: string;
  word: string;
  phonetic: string;
}> = [
  { language: "es", sentence: "El lenguaje es la llave.", word: "lenguaje", phonetic: "lengwaxe" },
  { language: "es", sentence: "El lenguaje es la llave.", word: "llave", phonetic: "ʝabe" },
  { language: "fr", sentence: "La clé est la culture.", word: "clé", phonetic: "kle" },
  { language: "fr", sentence: "La clé est la culture.", word: "est", phonetic: "ɛ" },
  { language: "it", sentence: "La chiave è qui.", word: "chiave", phonetic: "kjave" },
  { language: "it", sentence: "La chiave è qui.", word: "è", phonetic: "ɛ" },
  { language: "pt", sentence: "A chave é nova.", word: "chave", phonetic: "ʃavi" },
  { language: "ru", sentence: "Язык — ключ к культуре.", word: "Язык", phonetic: "Yazyk" },
  { language: "ru", sentence: "Язык — ключ к культуре.", word: "ключ", phonetic: "klyuch" },
  { language: "uk", sentence: "Мова — ключ до культури.", word: "Мова", phonetic: "Mova" },
  { language: "el", sentence: "Η γλώσσα είναι το κλειδί.", word: "γλώσσα", phonetic: "glossa" },
  { language: "el", sentence: "Η γλώσσα είναι το κλειδί.", word: "είναι", phonetic: "ine" },
  { language: "ar", sentence: "اللغة مفتاح الثقافة.", word: "اللغة", phonetic: "allgha" },
  { language: "hi", sentence: "भाषा संस्कृति की कुंजी है।", word: "भाषा", phonetic: "bhāṣā" },
  { language: "hi", sentence: "मुझे पढ़ना पसंद है।", word: "पढ़ना", phonetic: "paṛhanā" },
];

describe("phonetics providers", () => {
  it.each(EXPECTED_WORD_CASES)(
    "$language: $word → $phonetic",
    async ({ language, sentence, word, phonetic }) => {
      expect(await wordPhonetic(language, sentence, word)).toBe(phonetic);
    }
  );

  it("preserves the text exactly for every sentence-based provider", async () => {
    const cases: Array<[LanguageCode, string]> = [
      ["es", "El lenguaje es la llave."],
      ["fr", "La clé est la culture."],
      ["it", "La chiave è qui."],
      ["pt", "A chave é nova."],
      ["ru", "Язык — ключ к культуре."],
      ["uk", "Мова — ключ до культури."],
      ["el", "Η γλώσσα είναι το κλειδί."],
      ["ar", "اللغة مفتاح الثقافة."],
      ["hi", "भाषा संस्कृति की कुंजी है।"],
      ["zh", "语言是文化的钥匙。"],
      ["ko", "언어는 문화의 열쇠이다."],
    ];
    for (const [language, sentence] of cases) {
      const result = await convertToPhonetics(language, sentence);
      expect(result.runs.map((run) => run.text).join(""), language).toBe(
        sentence
      );
    }
  });

  it("segments Chinese into words with pinyin per word", async () => {
    const result = await convertToPhonetics("zh", "语言是文化的钥匙。");
    expect(result.granularity).toBe("word");
    expect(result.runs.map((run) => run.text)).toEqual([
      "语言",
      "是",
      "文化",
      "的",
      "钥匙",
      "。",
    ]);
    expect(result.runs.find((run) => run.text === "语言")?.phonetic).toBe(
      "yǔ yán"
    );
    expect(result.runs.find((run) => run.text === "钥匙")?.phonetic).toBe(
      "yào shi"
    );
    expect(result.runs.find((run) => run.text === "。")?.isWord).toBe(false);
  });

  it("keeps non-Chinese words in Chinese text without pinyin", async () => {
    const result = await convertToPhonetics("zh", "iPhone");
    expect(result.runs.map((run) => run.text).join("")).toBe("iPhone");
    expect(result.runs[0]?.isWord).toBe(true);
    expect(result.runs[0]?.phonetic).toBe("");
  });

  it("produces per-syllable romanization for Korean", async () => {
    const result = await convertToPhonetics("ko", "문화");
    expect(result.granularity).toBe("character");
    expect(result.runs.find((run) => run.text === "문")?.phonetic).toBe("mun");
    expect(result.runs.find((run) => run.text === "화")?.phonetic).toBe("hwa");
  });

  it("falls back to identity runs when a provider fails (ja without dictionary)", async () => {
    const result = await convertToPhonetics("ja", "日本語");
    expect(result.runs.map((run) => run.text).join("")).toBe("日本語");
  });

  it("handles empty input safely", async () => {
    const result = await convertToPhonetics("es", "");
    expect(result.runs).toHaveLength(1);
    expect(result.runs[0].text).toBe("");
  });
});
