import { decodeText, normalizeText } from "./decode";
import { extractDocx } from "./docx";
import { extractEpub } from "./epub";
import { ArticleImportError } from "./errors";
import { extractHtmlTitle, htmlToText } from "./html";
import { extractOdt } from "./odt";
import { extractPdf } from "./pdf";
import { parseRtf } from "./rtf";
import { titleFromFileName } from "./titles";
import type { LanguageCode } from "@/types";

export { ArticleImportError } from "./errors";
export type { ArticleImportErrorCode } from "./errors";
export { titleFromFileName } from "./titles";

export type ArticleImportFormat =
  | "pdf"
  | "txt"
  | "md"
  | "html"
  | "rtf"
  | "docx"
  | "odt"
  | "epub";

export interface ArticleImportFormatDef {
  format: ArticleImportFormat;
  label: string;
  extensions: string[];
  mimeTypes: string[];
}

export const ARTICLE_IMPORT_FORMATS: ArticleImportFormatDef[] = [
  { format: "pdf", label: "PDF", extensions: [".pdf"], mimeTypes: ["application/pdf"] },
  {
    format: "txt",
    label: "TXT",
    extensions: [".txt"],
    mimeTypes: ["text/plain"],
  },
  {
    format: "md",
    label: "Markdown",
    extensions: [".md", ".markdown"],
    mimeTypes: ["text/markdown", "text/x-markdown"],
  },
  {
    format: "html",
    label: "HTML",
    extensions: [".html", ".htm"],
    mimeTypes: ["text/html", "application/xhtml+xml"],
  },
  {
    format: "rtf",
    label: "RTF",
    extensions: [".rtf"],
    mimeTypes: ["application/rtf", "text/rtf"],
  },
  {
    format: "docx",
    label: "DOCX",
    extensions: [".docx"],
    mimeTypes: [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
  },
  {
    format: "odt",
    label: "ODT",
    extensions: [".odt"],
    mimeTypes: ["application/vnd.oasis.opendocument.text"],
  },
  {
    format: "epub",
    label: "EPUB",
    extensions: [".epub"],
    mimeTypes: ["application/epub+zip"],
  },
];

/** Human list of supported formats, e.g. "PDF, TXT, Markdown, HTML, RTF, DOCX, ODT or EPUB" */
export const ARTICLE_IMPORT_FORMAT_LIST = `${
  ARTICLE_IMPORT_FORMATS.slice(0, -1).map((entry) => entry.label).join(", ")
} or ${ARTICLE_IMPORT_FORMATS[ARTICLE_IMPORT_FORMATS.length - 1].label}`;

/** Value for an <input type="file" accept="…"> attribute */
export const ARTICLE_IMPORT_ACCEPT = Array.from(
  new Set(
    ARTICLE_IMPORT_FORMATS.flatMap((entry) => [
      ...entry.extensions,
      ...entry.mimeTypes,
    ])
  )
).join(",");

export const MAX_ARTICLE_FILE_BYTES = 25 * 1024 * 1024;

export interface ParsedArticle {
  /** Original file name, e.g. "Mi_articulo.pdf" */
  sourceName: string;
  format: ArticleImportFormat;
  title: string;
  content: string;
  /** Language detected from the extracted text, or null when it can't be told */
  language: LanguageCode | null;
  /** True when the content was cut at the import limits */
  truncated: boolean;
}

/** The parts of a File the importer needs (lets tests pass any File-like object) */
export type ArticleFileLike = Pick<File, "name" | "size" | "arrayBuffer"> & {
  type?: string;
};

/** Detect the file format from the extension, then from the MIME type */
export function detectArticleFormat(
  fileName: string,
  mimeType = ""
): ArticleImportFormat | null {
  const lower = fileName.toLowerCase();
  const extension = lower.includes(".") ? lower.slice(lower.lastIndexOf(".")) : "";
  for (const entry of ARTICLE_IMPORT_FORMATS) {
    if (entry.extensions.includes(extension)) return entry.format;
  }
  const mime = mimeType.split(";")[0].trim().toLowerCase();
  if (!mime) return null;
  for (const entry of ARTICLE_IMPORT_FORMATS) {
    if (entry.mimeTypes.includes(mime)) return entry.format;
  }
  return null;
}

/**
 * Guess the language of extracted text from its script. Only returns a
 * language when the script makes it obvious (CJK, Korean, Arabic, Devanagari,
 * Greek); Latin and Cyrillic text returns null so the caller can use its
 * default language instead of guessing wrong.
 */
export function guessLanguage(text: string): LanguageCode | null {
  const sample = text.slice(0, 4000);
  const count = (pattern: RegExp) => (sample.match(pattern) ?? []).length;
  const letters = count(/\p{L}/gu);
  if (letters === 0) return null;

  const kana = count(/[\u3040-\u30ff]/g);
  const han = count(/[\u3400-\u4dbf\u4e00-\u9fff]/g);
  if (kana > 0 && (kana + han) / letters > 0.3) return "ja";
  if (count(/[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/g) / letters > 0.3) {
    return "ko";
  }
  if (count(/[\u0600-\u06ff\u0750-\u077f]/g) / letters > 0.3) return "ar";
  if (count(/[\u0900-\u097f]/g) / letters > 0.3) return "hi";
  if (count(/[\u0370-\u03ff]/g) / letters > 0.3) return "el";
  if (han / letters > 0.3) return "zh";
  return null;
}

/** Split optional YAML front matter (--- … ---) off a Markdown file */
export function splitFrontMatter(markdown: string): {
  title: string | null;
  body: string;
} {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(markdown);
  if (!match) return { title: null, body: markdown };
  const titleMatch = /^title\s*:\s*(.+)$/mi.exec(match[1]);
  const rawTitle = titleMatch
    ? titleMatch[1].trim().replace(/^["']|["']$/g, "").trim()
    : "";
  return {
    title: rawTitle || null,
    body: markdown.slice(match[0].length),
  };
}

/**
 * Parse an uploaded file into article content. Everything happens on this
 * device; nothing is sent to a server. Throws ArticleImportError with a
 * user-readable message when the file can't be imported.
 */
export async function parseArticleFile(
  file: ArticleFileLike
): Promise<ParsedArticle> {
  const format = detectArticleFormat(file.name, file.type ?? "");
  if (!format) {
    throw new ArticleImportError(
      "unsupported",
      `“${file.name}” is not a supported file type. Use ${ARTICLE_IMPORT_FORMAT_LIST}.`
    );
  }
  if (file.size > MAX_ARTICLE_FILE_BYTES) {
    const limitMb = Math.round(MAX_ARTICLE_FILE_BYTES / (1024 * 1024));
    throw new ArticleImportError(
      "too-large",
      `“${file.name}” is larger than ${limitMb} MB.`
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  let title: string | null = null;
  let content = "";
  let truncated = false;

  try {
    switch (format) {
      case "txt":
        content = normalizeText(decodeText(bytes));
        break;
      case "md": {
        const { title: frontMatterTitle, body } = splitFrontMatter(
          decodeText(bytes)
        );
        title = frontMatterTitle;
        content = normalizeText(body);
        break;
      }
      case "html": {
        const html = decodeText(bytes);
        title = extractHtmlTitle(html);
        content = htmlToText(html);
        break;
      }
      case "rtf":
        content = parseRtf(bytes);
        break;
      case "pdf": {
        const result = await extractPdf(bytes);
        title = result.title;
        content = result.content;
        truncated = result.truncated;
        break;
      }
      case "docx": {
        const result = await extractDocx(bytes);
        title = result.title;
        content = normalizeText(result.content);
        break;
      }
      case "odt": {
        const result = await extractOdt(bytes);
        title = result.title;
        content = normalizeText(result.content);
        break;
      }
      case "epub": {
        const result = await extractEpub(bytes);
        title = result.title;
        content = normalizeText(result.content);
        break;
      }
    }
  } catch (error) {
    if (error instanceof ArticleImportError) throw error;
    console.error("Article import failed", error);
    throw new ArticleImportError(
      "parse-failed",
      `“${file.name}” could not be read. It may be damaged or in an unexpected format.`
    );
  }

  if (!content.trim()) {
    throw new ArticleImportError(
      "empty",
      `No readable text was found in “${file.name}”.`
    );
  }

  return {
    sourceName: file.name,
    format,
    title: title?.trim() || titleFromFileName(file.name),
    content,
    language: guessLanguage(content),
    truncated,
  };
}
