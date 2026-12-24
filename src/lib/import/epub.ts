import { decodeText } from "./decode";
import { ArticleImportError } from "./errors";
import { decodeEntities, htmlToText } from "./html";
import { cleanMetadataTitle } from "./titles";
import { unzipSelected } from "./zip";

export interface EpubExtractionResult {
  title: string | null;
  content: string;
}

export interface EpubManifestItem {
  id: string;
  href: string;
  mediaType: string;
}

export interface EpubPackage {
  title: string | null;
  spine: string[];
  manifest: EpubManifestItem[];
}

function parseXmlAttributes(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(source)) !== null) {
    attrs[match[1]] = decodeEntities(match[2] ?? match[3] ?? "");
  }
  return attrs;
}

/** Read the path of the OPF package document from META-INF/container.xml */
export function parseEpubContainerXml(xml: string): string | null {
  const match = /<rootfile\b[^>]*full-path="([^"]+)"/.exec(xml);
  return match ? decodeEntities(match[1]) : null;
}

/** Read the title, manifest and reading order from an EPUB package document */
export function parseEpubOpf(xml: string): EpubPackage {
  const titleMatch = /<dc:title[^>]*>([\s\S]*?)<\/dc:title>/.exec(xml);
  const title = cleanMetadataTitle(titleMatch ? decodeEntities(titleMatch[1]) : null);

  const manifest: EpubManifestItem[] = [];
  const itemRe = /<item\b([^>]*?)\/?>/g;
  let match: RegExpExecArray | null;
  while ((match = itemRe.exec(xml)) !== null) {
    const attrs = parseXmlAttributes(match[1]);
    if (attrs.id && attrs.href) {
      manifest.push({
        id: attrs.id,
        href: attrs.href,
        mediaType: attrs["media-type"] ?? "",
      });
    }
  }

  const spine: string[] = [];
  const itemrefRe = /<itemref\b([^>]*?)\/?>/g;
  while ((match = itemrefRe.exec(xml)) !== null) {
    const attrs = parseXmlAttributes(match[1]);
    if (attrs.idref) spine.push(attrs.idref);
  }
  return { title, spine, manifest };
}

/** Resolve an href from the package document against its folder in the ZIP */
export function resolveZipPath(baseDir: string, href: string): string {
  let clean = href.split("#")[0].split("?")[0].replace(/\\/g, "/");
  try {
    clean = decodeURIComponent(clean);
  } catch {
    // Keep the raw href when it contains invalid percent escapes
  }
  const segments = clean.startsWith("/")
    ? []
    : baseDir.split("/").filter(Boolean);
  for (const part of clean.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") segments.pop();
    else segments.push(part);
  }
  return segments.join("/");
}

function readZipText(files: Record<string, Uint8Array>, path: string): string | null {
  let entry: Uint8Array | undefined = files[path];
  if (!entry) {
    const lowerPath = path.toLowerCase();
    const key = Object.keys(files).find((name) => name.toLowerCase() === lowerPath);
    entry = key ? files[key] : undefined;
  }
  return entry ? decodeText(entry) : null;
}

/** Extract the chapters of an EPUB book (in spine order) as one text */
export async function extractEpub(bytes: Uint8Array): Promise<EpubExtractionResult> {
  let files: Record<string, Uint8Array>;
  try {
    files = await unzipSelected(bytes, (name) => /\.(x?html?|opf|xml)$/i.test(name));
  } catch {
    throw new ArticleImportError(
      "parse-failed",
      "This EPUB could not be opened. It may be damaged or protected by DRM."
    );
  }

  const containerXml = readZipText(files, "META-INF/container.xml");
  const opfPath = containerXml ? parseEpubContainerXml(containerXml) : null;
  const opfXml = opfPath ? readZipText(files, opfPath) : null;
  if (!opfPath || !opfXml) {
    throw new ArticleImportError(
      "parse-failed",
      "This EPUB could not be opened. It is missing its package document."
    );
  }

  const { title, spine, manifest } = parseEpubOpf(opfXml);
  const baseDir = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/")) : "";
  const byId = new Map(manifest.map((item) => [item.id, item]));
  const chapters: string[] = [];
  for (const idref of spine) {
    const item = byId.get(idref);
    if (!item) continue;
    if (item.mediaType && !/html/i.test(item.mediaType)) continue;
    const chapterXml = readZipText(files, resolveZipPath(baseDir, item.href));
    if (!chapterXml) continue;
    const chapter = htmlToText(chapterXml);
    if (chapter) chapters.push(chapter);
  }

  if (chapters.length === 0) {
    throw new ArticleImportError(
      "parse-failed",
      "No readable chapters were found in this EPUB."
    );
  }
  return { title, content: chapters.join("\n\n") };
}
