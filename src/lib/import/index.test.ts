import { describe, expect, it } from "vitest";
import {
  ArticleImportError,
  detectArticleFormat,
  guessLanguage,
  parseArticleFile,
  splitFrontMatter,
  titleFromFileName,
} from "./index";

const file = (content: string | Uint8Array, name: string, type = "") =>
  new File([typeof content === "string" ? content : content.slice()], name, {
    type,
  });

describe("detectArticleFormat", () => {
  it("detects formats by extension, then MIME type", () => {
    expect(detectArticleFormat("Mi artículo.PDF")).toBe("pdf");
    expect(detectArticleFormat("notes.md")).toBe("md");
    expect(detectArticleFormat("upload", "application/pdf")).toBe("pdf");
    expect(detectArticleFormat("page", "text/html; charset=utf-8")).toBe("html");
    expect(detectArticleFormat("archive.zip", "application/zip")).toBeNull();
  });
});

describe("titleFromFileName", () => {
  it("turns file names into readable titles", () => {
    expect(titleFromFileName("mi_articulo-final.pdf")).toBe("mi articulo final");
    expect(titleFromFileName("notes.txt")).toBe("notes");
    expect(titleFromFileName(".txt")).toBe("Untitled article");
  });
});

describe("guessLanguage", () => {
  it("detects languages with distinctive scripts", () => {
    expect(guessLanguage("言語は文化の鍵であり、読書は学びを楽しくします。")).toBe("ja");
    expect(guessLanguage("语言是文化的钥匙，阅读让学习变得轻松。")).toBe("zh");
    expect(guessLanguage("언어는 문화의 열쇠이고, 독서는 배움을 즐겁게 합니다.")).toBe("ko");
    expect(guessLanguage("اللغة مفتاح الثقافة، والقراءة تجعل التعلم ممتعاً.")).toBe("ar");
    expect(guessLanguage("Η γλώσσα είναι το κλειδί του πολιτισμού.")).toBe("el");
    expect(guessLanguage("भाषा संस्कृति की कुंजी है।")).toBe("hi");
  });

  it("returns null for Latin, Cyrillic and empty text", () => {
    expect(guessLanguage("Hola mundo, ¿cómo estás?")).toBeNull();
    expect(guessLanguage("Привет, как дела?")).toBeNull();
    expect(guessLanguage("")).toBeNull();
  });
});

describe("splitFrontMatter", () => {
  it("reads the title from YAML front matter and returns the body", () => {
    const { title, body } = splitFrontMatter(
      '---\ntitle: "Mi artículo"\ntags: [a]\n---\n# Hola\n\nTexto.'
    );
    expect(title).toBe("Mi artículo");
    expect(body).toBe("# Hola\n\nTexto.");
  });

  it("leaves markdown without front matter untouched", () => {
    expect(splitFrontMatter("Just text").title).toBeNull();
  });
});

describe("parseArticleFile", () => {
  it("imports plain text files", async () => {
    const parsed = await parseArticleFile(
      file("Hola mundo.\r\n\r\nSegunda línea.", "mi_texto.txt", "text/plain")
    );
    expect(parsed.format).toBe("txt");
    expect(parsed.title).toBe("mi texto");
    expect(parsed.content).toBe("Hola mundo.\n\nSegunda línea.");
    expect(parsed.language).toBeNull();
    expect(parsed.truncated).toBe(false);
  });

  it("decodes GBK text and guesses Chinese", async () => {
    const parsed = await parseArticleFile(
      file(new Uint8Array([0xd6, 0xd0, 0xce, 0xc4, 0xa1, 0xa3]), "zh.txt")
    );
    expect(parsed.content).toBe("中文。");
    expect(parsed.language).toBe("zh");
  });

  it("imports HTML with its title", async () => {
    const parsed = await parseArticleFile(
      file(
        "<html><head><title>Noticia</title></head><body><p>Hola.</p></body></html>",
        "page.html"
      )
    );
    expect(parsed.title).toBe("Noticia");
    expect(parsed.content).toBe("Hola.");
  });

  it("imports Markdown with front matter", async () => {
    const parsed = await parseArticleFile(
      file("---\ntitle: Mi título\n---\n# Sección\n\nTexto.", "doc.md")
    );
    expect(parsed.format).toBe("md");
    expect(parsed.title).toBe("Mi título");
    expect(parsed.content).toBe("# Sección\n\nTexto.");
  });

  it("imports RTF files", async () => {
    const parsed = await parseArticleFile(
      file("{\\rtf1\\ansi Hola\\par Adi\\'f3s}", "nota.rtf")
    );
    expect(parsed.format).toBe("rtf");
    expect(parsed.content).toBe("Hola\nAdiós");
  });

  it("reports unsupported and empty files with import errors", async () => {
    const unsupported = await parseArticleFile(
      file("PK", "archive.zip", "application/zip")
    ).catch((error: unknown) => error);
    expect(unsupported).toBeInstanceOf(ArticleImportError);
    expect(unsupported).toMatchObject({ code: "unsupported" });

    await expect(parseArticleFile(file("   \n  ", "blank.txt"))).rejects.toMatchObject({
      code: "empty",
    });
  });
});
