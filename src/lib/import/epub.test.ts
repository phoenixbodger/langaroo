import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import {
  extractEpub,
  parseEpubContainerXml,
  parseEpubOpf,
  resolveZipPath,
} from "./epub";

const containerXml = `<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`;
const opfXml = `<?xml version="1.0"?><package><metadata><dc:title>Mi libro</dc:title></metadata><manifest><item id="ch1" href="text/ch1.xhtml" media-type="application/xhtml+xml"/><item id="ch2" href="text/ch2.xhtml" media-type="application/xhtml+xml"/><item id="cover" href="img/cover.jpg" media-type="image/jpeg"/></manifest><spine><itemref idref="ch1"/><itemref idref="cover"/><itemref idref="ch2"/></spine></package>`;
const chapter1 = `<html><head><title>Cap</title><style>p{}</style></head><body><h1>Capítulo 1</h1><p>Hola mundo.</p></body></html>`;
const chapter2 = `<html><body><p>Segundo capítulo.</p></body></html>`;

describe("parseEpubOpf", () => {
  it("reads the title, manifest and spine order", () => {
    const parsed = parseEpubOpf(opfXml);
    expect(parsed.title).toBe("Mi libro");
    expect(parsed.spine).toEqual(["ch1", "cover", "ch2"]);
    expect(parsed.manifest).toHaveLength(3);
  });
});

describe("parseEpubContainerXml", () => {
  it("reads the rootfile path", () => {
    expect(parseEpubContainerXml(containerXml)).toBe("OEBPS/content.opf");
  });
});

describe("resolveZipPath", () => {
  it("resolves hrefs relative to the package document", () => {
    expect(resolveZipPath("OEBPS", "text/ch1.xhtml")).toBe("OEBPS/text/ch1.xhtml");
    expect(resolveZipPath("OEBPS/text", "../img/a.png")).toBe("OEBPS/img/a.png");
    expect(resolveZipPath("OEBPS", "/root.xhtml")).toBe("root.xhtml");
  });
});

describe("extractEpub", () => {
  it("extracts chapters in spine order and skips non-text items", async () => {
    const bytes = zipSync({
      mimetype: strToU8("application/epub+zip"),
      "META-INF/container.xml": strToU8(containerXml),
      "OEBPS/content.opf": strToU8(opfXml),
      "OEBPS/text/ch1.xhtml": strToU8(chapter1),
      "OEBPS/text/ch2.xhtml": strToU8(chapter2),
      "OEBPS/img/cover.jpg": new Uint8Array([0xff, 0xd8, 0xff]),
    });
    const result = await extractEpub(bytes);
    expect(result.title).toBe("Mi libro");
    expect(result.content).toBe(
      "Capítulo 1\nHola mundo.\n\nSegundo capítulo."
    );
  });

  it("rejects archives without a package document", async () => {
    await expect(
      extractEpub(zipSync({ mimetype: strToU8("application/epub+zip") }))
    ).rejects.toMatchObject({ code: "parse-failed" });
  });
});
