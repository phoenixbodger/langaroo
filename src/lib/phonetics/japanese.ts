import type { PhoneticRun, PhoneticsProvider } from "@/types";

interface KuromojiToken {
  surface_form: string;
  reading?: string;
  pos?: string;
}

interface AnalyzerLike {
  init(): Promise<void>;
  parse(text: string): Promise<KuromojiToken[]>;
}

const KANJI_RE = /[\u3400-\u4dbf\u4e00-\u9fff]/;

let analyzerPromise: Promise<AnalyzerLike> | null = null;

function getAnalyzer(): Promise<AnalyzerLike> {
  if (!analyzerPromise) {
    analyzerPromise = (async () => {
      const kuroshiroModule = await import("kuroshiro-analyzer-kuromoji");
      const KuromojiAnalyzer = kuroshiroModule.default;
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
      // Dictionary files are copied from node_modules/kuromoji/dict by
      // scripts/copy-kuromoji-dict.mjs (see package.json "prebuild"/"postinstall")
      const analyzer = new KuromojiAnalyzer({
        dictPath: `${basePath}/dict`,
      }) as unknown as AnalyzerLike;
      await analyzer.init();
      return analyzer;
    })().catch((error) => {
      analyzerPromise = null; // allow retry after a transient failure
      throw error;
    });
  }
  return analyzerPromise;
}

function katakanaToHiragana(input: string): string {
  return input.replace(/[\u30a1-\u30f6]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0x60)
  );
}

/**
 * Japanese → furigana (hiragana readings) on kanji-bearing morphemes using
 * the kuromoji morphological analyzer.
 */
export const japaneseProvider: PhoneticsProvider = {
  language: "ja",
  label: "Furigana",
  granularity: "character",
  async convert(text) {
    const analyzer = await getAnalyzer();
    const tokens = await analyzer.parse(text);
    const runs: PhoneticRun[] = tokens.map((token) => {
      const surface = token.surface_form;
      const pos = token.pos ?? "";
      const isWord =
        surface.trim().length > 0 && pos !== "記号" && pos !== "空白";
      const hasKanji = KANJI_RE.test(surface);
      const reading = token.reading
        ? katakanaToHiragana(token.reading)
        : "";
      return {
        text: surface,
        phonetic:
          isWord && hasKanji && reading && reading !== surface ? reading : "",
        isWord,
      };
    });
    return { language: "ja", runs, granularity: "character" };
  },
};
