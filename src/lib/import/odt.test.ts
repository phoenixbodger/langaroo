import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { extractOdt, parseOdtContentXml } from "./odt";

const contentXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis" xmlns:text="urn:oasis">
<office:body><office:text>
<text:h text:outline-level="1">Título</text:h>
<text:p>Hola <text:span>mundo</text:span>.<text:s text:c="2"/>Fin.</text:p>
<text:p>Línea<text:line-break/>siguiente</text:p>
<text:p>Texto<office:annotation><text:p>Nota</text:p></office:annotation> limpio.</text:p>
<text:p>Tab<text:tab/>aquí</text:p>
</office:text></office:body></office:document-content>`;

describe("parseOdtContentXml", () => {
  it("converts headings, paragraphs, spaces and breaks; drops annotations", () => {
    expect(parseOdtContentXml(contentXml)).toBe(
      "# Título\n\nHola mundo.  Fin.\n\nLínea\nsiguiente\n\nTexto limpio.\n\nTab\taquí"
    );
  });
});

describe("extractOdt", () => {
  it("reads text and title from an ODT archive", async () => {
    const bytes = zipSync({
      mimetype: strToU8("application/vnd.oasis.opendocument.text"),
      "content.xml": strToU8(contentXml),
      "meta.xml": strToU8(
        `<office:document-meta><office:meta><dc:title>Mi odt</dc:title></office:meta></office:document-meta>`
      ),
    });
    const result = await extractOdt(bytes);
    expect(result.title).toBe("Mi odt");
    expect(result.content).toContain("# Título");
  });

  it("rejects archives without content.xml", async () => {
    await expect(
      extractOdt(zipSync({ mimetype: strToU8("x") }))
    ).rejects.toMatchObject({ code: "parse-failed" });
  });
});
