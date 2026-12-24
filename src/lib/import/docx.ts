import { decodeText } from "./decode";
import { ArticleImportError } from "./errors";
import { decodeEntities } from "./html";
import { cleanMetadataTitle } from "./titles";
import { unzipSelected } from "./zip";

export interface DocxExtractionResult {
  title: string | null;
  content: string;
}

const HEADING_STYLE = /^heading\s*(\d+)$/i;

/** Flatten the text inside one paragraph: runs, tabs and breaks */
function parseDocxRuns(xml: string): string {
  let text = "";
  const tokenRe =
    /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*\/>|<w:(?:br|cr)\b[^>]*\/>|<w:noBreakHyphen\b[^>]*\/>|<w:softHyphen\b[^>]*\/>/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(xml)) !== null) {
    if (match[1] !== undefined) {
      text += decodeEntities(match[1]);
    } else if (match[0].startsWith("<w:tab")) {
      text += "\t";
    } else if (match[0].startsWith("<w:noBreakHyphen")) {
      text += "-";
    } else if (match[0].startsWith("<w:softHyphen")) {
      continue;
    } else {
      text += "\n";
    }
  }
  return text;
}

/**
 * Convert the body of word/document.xml to Markdown-ish text. Headings become
 * `#` headings; tables, lists and images are flattened to lines.
 */
export function parseDocxDocumentXml(xml: string): string {
  const blocks: string[] = [];
  const paragraphRe = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  let match: RegExpExecArray | null;
  while ((match = paragraphRe.exec(xml)) !== null) {
    const body = match[1];
    const text = parseDocxRuns(body).trim();
    if (!text) continue;
    const style =
      /<w:pStyle\b[^>]*w:val="([^"]*)"/.exec(body)?.[1] ?? "";
    const heading = HEADING_STYLE.exec(style);
    if (heading) {
      const level = Math.min(6, Math.max(1, Number(heading[1])));
      blocks.push(`${"#".repeat(level)} ${text}`);
    } else {
      blocks.push(text);
    }
  }
  return blocks.join("\n\n");
}

/** Read the document title from docProps/core.xml */
export function parseDocxCoreXml(xml: string): string | null {
  const match = /<dc:title>([\s\S]*?)<\/dc:title>/.exec(xml);
  return cleanMetadataTitle(match ? decodeEntities(match[1]) : null);
}

/** Extract text from a Word (DOCX) file */
export async function extractDocx(bytes: Uint8Array): Promise<DocxExtractionResult> {
  let files: Record<string, Uint8Array>;
  try {
    files = await unzipSelected(
      bytes,
      (name) => name === "word/document.xml" || name === "docProps/core.xml"
    );
  } catch {
    throw new ArticleImportError(
      "parse-failed",
      "This Word document could not be opened. It may be damaged or password-protected."
    );
  }

  const documentEntry = files["word/document.xml"];
  if (!documentEntry) {
    throw new ArticleImportError(
      "parse-failed",
      "This Word document has no readable content (word/document.xml is missing)."
    );
  }
  const coreEntry = files["docProps/core.xml"];
  return {
    title: coreEntry ? parseDocxCoreXml(decodeText(coreEntry)) : null,
    content: parseDocxDocumentXml(decodeText(documentEntry)),
  };
}
