import { decodeText } from "./decode";
import { ArticleImportError } from "./errors";
import { decodeEntities } from "./html";
import { cleanMetadataTitle } from "./titles";
import { unzipSelected } from "./zip";

export interface OdtExtractionResult {
  title: string | null;
  content: string;
}

/** Flatten the inline XML of an ODT paragraph or heading */
function parseOdtInline(xml: string): string {
  return decodeEntities(
    xml
      .replace(/<text:s\b([^>]*)\/>/g, (_match, attrs: string) => {
        const count = Number(/text:c="(\d+)"/.exec(attrs)?.[1] ?? 1);
        return count > 0 && count < 100 ? " ".repeat(count) : " ";
      })
      .replace(/<text:tab\b[^>]*\/>/g, "\t")
      .replace(/<text:line-break\b[^>]*\/>/g, "\n")
      .replace(/<[^>]+>/g, "")
  );
}

/**
 * Convert an ODT content.xml body to Markdown-ish text. Headings become `#`
 * headings, paragraphs become plain paragraphs; comments (annotations) and
 * tracked changes are dropped.
 */
export function parseOdtContentXml(xml: string): string {
  const cleaned = xml
    .replace(/<office:annotation\b[\s\S]*?<\/office:annotation>/g, "")
    .replace(/<text:tracked-changes\b[\s\S]*?<\/text:tracked-changes>/g, "")
    .replace(/<office:forms\b[\s\S]*?<\/office:forms>/g, "");

  const blocks: string[] = [];
  const blockRe = /<text:(h|p)\b([^>]*)>([\s\S]*?)<\/text:\1\s*>/g;
  let match: RegExpExecArray | null;
  while ((match = blockRe.exec(cleaned)) !== null) {
    const [, kind, attrs, inner] = match;
    const text = parseOdtInline(inner).trim();
    if (!text) continue;
    if (kind === "h") {
      const levelAttr = /text:outline-level="(\d+)"/.exec(attrs)?.[1];
      const level = Math.min(6, Math.max(1, Number(levelAttr ?? 1)));
      blocks.push(`${"#".repeat(level)} ${text}`);
    } else {
      blocks.push(text);
    }
  }
  return blocks.join("\n\n");
}

/** Read the document title from meta.xml */
export function parseOdtMetaXml(xml: string): string | null {
  const match = /<dc:title[^>]*>([\s\S]*?)<\/dc:title>/.exec(xml);
  return cleanMetadataTitle(match ? decodeEntities(match[1]) : null);
}

/** Extract text from an OpenDocument (ODT) file */
export async function extractOdt(bytes: Uint8Array): Promise<OdtExtractionResult> {
  let files: Record<string, Uint8Array>;
  try {
    files = await unzipSelected(
      bytes,
      (name) => name === "content.xml" || name === "meta.xml"
    );
  } catch {
    throw new ArticleImportError(
      "parse-failed",
      "This OpenDocument file could not be opened. It may be damaged or password-protected."
    );
  }

  const contentEntry = files["content.xml"];
  if (!contentEntry) {
    throw new ArticleImportError(
      "parse-failed",
      "This OpenDocument file has no readable content (content.xml is missing)."
    );
  }
  const metaEntry = files["meta.xml"];
  return {
    title: metaEntry ? parseOdtMetaXml(decodeText(metaEntry)) : null,
    content: parseOdtContentXml(decodeText(contentEntry)),
  };
}
