import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { extractDocx, parseDocxDocumentXml } from "./docx";

const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Título</w:t></w:r></w:p>
<w:p><w:r><w:t xml:space="preserve">Hola </w:t></w:r><w:r><w:t>mundo &amp; amigos</w:t></w:r></w:p>
<w:p><w:r><w:t>Línea</w:t><w:br/><w:t>siguiente</w:t></w:r></w:p>
<w:p><w:r><w:delText>borrado</w:delText><w:t>conservado</w:t></w:r></w:p>
<w:p><w:r><w:t>Col1</w:t></w:r><w:r><w:tab/><w:t>Col2</w:t></w:r></w:p>
</w:body></w:document>`;

describe("parseDocxDocumentXml", () => {
  it("converts headings, paragraphs, breaks and tabs", () => {
    expect(parseDocxDocumentXml(documentXml)).toBe(
      "# Título\n\nHola mundo & amigos\n\nLínea\nsiguiente\n\nconservado\n\nCol1\tCol2"
    );
  });
});

describe("extractDocx", () => {
  it("reads text and title from a DOCX archive", async () => {
    const bytes = zipSync({
      "word/document.xml": strToU8(documentXml),
      "docProps/core.xml": strToU8(
        `<cp:coreProperties xmlns:dc="dc"><dc:title>Mi documento</dc:title></cp:coreProperties>`
      ),
      "word/media/image1.png": strToU8("not read"),
    });
    const result = await extractDocx(bytes);
    expect(result.title).toBe("Mi documento");
    expect(result.content).toContain("# Título");
  });

  it("rejects archives that are not Word documents", async () => {
    const bytes = zipSync({ "hello.txt": strToU8("hi") });
    await expect(extractDocx(bytes)).rejects.toMatchObject({
      code: "parse-failed",
    });
    await expect(extractDocx(strToU8("not a zip"))).rejects.toMatchObject({
      code: "parse-failed",
    });
  });
});
