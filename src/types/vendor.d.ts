declare module "kuroshiro-analyzer-kuromoji" {
  interface KuromojiAnalyzerOptions {
    dictPath?: string;
  }

  interface KuromojiToken {
    surface_form: string;
    reading?: string;
    pronunciation?: string;
    pos?: string;
    pos_detail_1?: string;
    basic_form?: string;
  }

  export default class KuromojiAnalyzer {
    constructor(options?: KuromojiAnalyzerOptions);
    init(): Promise<void>;
    parse(text: string): Promise<KuromojiToken[]>;
  }
}
