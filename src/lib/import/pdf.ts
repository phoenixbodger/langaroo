import { normalizeText } from "./decode";
import { ArticleImportError } from "./errors";
import { cleanMetadataTitle } from "./titles";

/** Minimal shape of a pdf.js text-content item (kept local to avoid coupling to pdf.js internals) */
export interface PdfTextItem {
  str: string;
  hasEOL?: boolean;
  transform?: number[];
  width?: number;
  height?: number;
}

interface PdfTextContent {
  items: unknown[];
}

interface PdfPageLike {
  getTextContent(): Promise<PdfTextContent>;
  cleanup?(): void;
}

interface PdfDocumentLike {
  numPages: number;
  getPage(pageNumber: number): Promise<PdfPageLike>;
  getMetadata(): Promise<{ info?: unknown }>;
  destroy(): Promise<void>;
}

export const MAX_PDF_PAGES = 300;
export const MAX_ARTICLE_CHARS = 2_000_000;

const CJK_NO_SPACE =
  /[\u3000-\u303f\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/;
const TERMINATORS = /[.!?…。！？:;：；]$/;
const CLOSERS = /[)\]'"”’»]$/;
const HYPHEN_END = /[\p{L}][-\u2010]$/u;

function isTextItem(item: unknown): item is PdfTextItem {
  return (
    typeof item === "object" &&
    item !== null &&
    typeof (item as { str?: unknown }).str === "string"
  );
}

function endsWithCjk(char: string): boolean {
  return CJK_NO_SPACE.test(char);
}

function shouldJoinLines(previous: string, next: string): boolean {
  const lastChar = previous.slice(-1);
  const firstChar = next[0] ?? "";
  if (TERMINATORS.test(previous) || CLOSERS.test(previous)) return false;
  if (endsWithCjk(lastChar) && endsWithCjk(firstChar)) return true;
  // Lowercase letters, Hangul, Arabic, Devanagari, … mean the sentence continues
  return /^\p{L}/u.test(firstChar) && !/^\p{Lu}/u.test(firstChar);
}

interface PdfLine {
  text: string;
  y: number;
  height: number;
}

/**
 * Rebuild readable text from pdf.js text-content items. Words are separated
 * using the gap between items, lines are detected from y positions and
 * `hasEOL`, hard-wrapped lines are joined back into sentences and larger
 * vertical gaps become paragraph breaks.
 */
export function assemblePdfText(items: unknown[]): string {
  const lines: PdfLine[] = [];
  let current: { text: string; y: number; height: number; endX: number } | null =
    null;

  const pushLine = () => {
    if (!current) return;
    const text = current.text.replace(/[ \t]+/g, " ").trim();
    lines.push({ text, y: current.y, height: current.height });
    current = null;
  };

  for (const item of items) {
    if (!isTextItem(item)) continue;
    const str = item.str;
    const transform = Array.isArray(item.transform) ? item.transform : undefined;
    const x = transform?.[4] ?? 0;
    const y = transform?.[5] ?? 0;
    const height = Math.abs(item.height ?? transform?.[3] ?? 10) || 10;
    const width = item.width ?? 0;
    const itemEnd = x + (width > 0 ? width : str.length * height * 0.5);

    if (
      current &&
      Math.abs(y - current.y) > Math.max(height, current.height) * 0.5
    ) {
      pushLine();
    }

    if (!current) {
      current = { text: str, y, height, endX: itemEnd };
    } else {
      const gap = x - current.endX;
      const lastChar = current.text.slice(-1);
      const firstChar = str[0] ?? "";
      const needsSpace =
        gap > Math.min(height, current.height) * 0.2 &&
        !/\s$/.test(current.text) &&
        !/^\s/.test(str) &&
        lastChar !== "" &&
        firstChar !== "" &&
        !endsWithCjk(lastChar) &&
        !endsWithCjk(firstChar);
      current.text += (needsSpace ? " " : "") + str;
      current.endX = Math.max(current.endX, itemEnd);
    }

    if (item.hasEOL) pushLine();
  }
  pushLine();

  const paragraphs: string[] = [];
  let paragraph = "";
  let previous: PdfLine | null = null;

  const flushParagraph = () => {
    const trimmed = paragraph.trim();
    if (trimmed) paragraphs.push(trimmed);
    paragraph = "";
    previous = null;
  };

  for (const line of lines) {
    if (!line.text) {
      flushParagraph();
      continue;
    }
    if (!previous) {
      paragraph = line.text;
      previous = line;
      continue;
    }

    const verticalGap = Math.abs(line.y - previous.y);
    if (verticalGap > Math.max(previous.height, line.height) * 1.9) {
      flushParagraph();
      paragraph = line.text;
      previous = line;
      continue;
    }

    if (shouldJoinLines(paragraph, line.text)) {
      if (HYPHEN_END.test(paragraph) && /^\p{Ll}/u.test(line.text)) {
        paragraph = paragraph.slice(0, -1) + line.text;
      } else {
        const lastChar = paragraph.slice(-1);
        const firstChar = line.text[0] ?? "";
        const joiner =
          endsWithCjk(lastChar) || endsWithCjk(firstChar) ? "" : " ";
        paragraph += joiner + line.text;
      }
    } else {
      flushParagraph();
      paragraph = line.text;
    }
    previous = line;
  }
  flushParagraph();

  return normalizeText(paragraphs.join("\n\n"));
}

let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null;

/** pdf.js 4.x uses Promise.withResolvers (Chrome 119+/Safari 17.4+) */
function ensurePromiseWithResolvers(): void {
  const promise = Promise as unknown as {
    withResolvers?: () => unknown;
  };
  if (typeof promise.withResolvers === "function") return;
  promise.withResolvers = function withResolvers<T>() {
    let resolve!: (value: T | PromiseLike<T>) => void;
    let reject!: (reason?: unknown) => void;
    const created = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise: created, resolve, reject };
  };
}

function loadPdfJs(): Promise<typeof import("pdfjs-dist")> {
  if (!pdfjsPromise) {
    ensurePromiseWithResolvers();
    pdfjsPromise = import("pdfjs-dist")
      .then((pdfjs) => {
        const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
        // The worker, CMaps and standard fonts are copied from
        // node_modules/pdfjs-dist by scripts/copy-pdf-assets.mjs
        // (see package.json "postinstall"/"dev"/"build").
        pdfjs.GlobalWorkerOptions.workerSrc = `${basePath}/pdfjs/pdf.worker.min.mjs`;
        return pdfjs;
      })
      .catch((error) => {
        pdfjsPromise = null; // allow retry after a transient failure
        throw error;
      });
  }
  return pdfjsPromise;
}

async function readPdfTitle(doc: PdfDocumentLike): Promise<string | null> {
  try {
    const metadata = await doc.getMetadata();
    const info = metadata.info as { Title?: unknown } | undefined;
    return cleanMetadataTitle(
      typeof info?.Title === "string" ? info.Title : null
    );
  } catch {
    return null;
  }
}

export interface PdfExtractionResult {
  title: string | null;
  content: string;
  truncated: boolean;
}

/**
 * Extract the text layer of a PDF in the browser using pdf.js. Supports
 * Chinese/Japanese PDFs through the packaged CMaps and standard fonts.
 */
export async function extractPdf(bytes: Uint8Array): Promise<PdfExtractionResult> {
  const pdfjs = await loadPdfJs();
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const loadingTask = pdfjs.getDocument({
    data: bytes,
    cMapUrl: `${basePath}/pdfjs/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${basePath}/pdfjs/standard_fonts/`,
  });

  let doc: PdfDocumentLike;
  try {
    doc = (await loadingTask.promise) as unknown as PdfDocumentLike;
  } catch (error) {
    await loadingTask.destroy().catch(() => undefined);
    const name = (error as { name?: string } | null)?.name;
    if (name === "PasswordException") {
      throw new ArticleImportError(
        "password",
        "This PDF is password-protected. Remove the password and try again."
      );
    }
    throw new ArticleImportError(
      "parse-failed",
      "This PDF could not be read. It may be damaged or use an unsupported feature."
    );
  }

  try {
    const title = await readPdfTitle(doc);
    const pageCount = Math.min(doc.numPages, MAX_PDF_PAGES);
    let truncated = doc.numPages > MAX_PDF_PAGES;
    const chunks: string[] = [];
    let totalChars = 0;

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
      const page = await doc.getPage(pageNumber);
      try {
        const textContent = await page.getTextContent();
        const pageText = assemblePdfText(textContent.items);
        if (pageText) chunks.push(pageText);
        totalChars += pageText.length;
      } finally {
        page.cleanup?.();
      }
      if (totalChars >= MAX_ARTICLE_CHARS) {
        truncated = true;
        break;
      }
    }

    let content = normalizeText(chunks.join("\n\n"));
    if (content.length > MAX_ARTICLE_CHARS) {
      content = `${content.slice(0, MAX_ARTICLE_CHARS).trimEnd()}…`;
      truncated = true;
    }
    if (!content) {
      throw new ArticleImportError(
        "scanned",
        "No text was found in this PDF. It is probably a scan of pages — OCR is not supported, so only PDFs with a text layer can be imported."
      );
    }
    return { title, content, truncated };
  } finally {
    await doc.destroy().catch(() => undefined);
  }
}
