import { describe, expect, it } from "vitest";
import { decodeEntities, extractHtmlTitle, htmlToText } from "./html";

describe("htmlToText", () => {
  it("keeps article text and converts blocks to lines", () => {
    const html = `<html><head><title>T</title><style>p{color:red}</style></head><body><nav>Menu</nav><h1>Hola</h1><p>Un <b>día</b> bonito.<br/>Segunda línea.</p><script>alert("x")</script><footer>Copyright</footer></body></html>`;
    expect(htmlToText(html)).toBe("Hola\nUn día bonito.\nSegunda línea.");
  });

  it("decodes named and numeric character references", () => {
    expect(
      htmlToText("<p>Tom &amp; Jerry &eacute;l&#232;ve &#8212; &#x2014; &nbsp;fin</p>")
    ).toBe("Tom & Jerry élève — — fin");
  });

  it("keeps angle brackets that are not tags", () => {
    expect(htmlToText("<p>a < b y c > d</p>")).toBe("a < b y c > d");
  });
});

describe("decodeEntities", () => {
  it("leaves unknown entities untouched", () => {
    expect(decodeEntities("&unknownentity; &amp;")).toBe("&unknownentity; &");
  });
});

describe("extractHtmlTitle", () => {
  it("reads and cleans the title element", () => {
    expect(
      extractHtmlTitle("<title> Mi   artículo &amp; más </title>")
    ).toBe("Mi artículo & más");
    expect(extractHtmlTitle("<p>No title</p>")).toBeNull();
  });
});
