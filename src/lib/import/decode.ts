/**
 * Decode the bytes of a text-like file. Handles UTF-8/UTF-16 byte-order marks,
 * falls back to GB18030 for GBK/GB18030 Chinese text files and finally to
 * windows-1252 for legacy single-byte encodings.
 */
export function decodeText(bytes: Uint8Array): string {
  if (hasPrefix(bytes, [0xef, 0xbb, 0xbf])) {
    return new TextDecoder("utf-8").decode(bytes.subarray(3));
  }
  if (hasPrefix(bytes, [0xff, 0xfe])) {
    return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  }
  if (hasPrefix(bytes, [0xfe, 0xff])) {
    return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  }

  const utf8 = tryDecode(bytes, "utf-8");
  if (utf8 !== null) return utf8;

  const gb = tryDecode(bytes, "gb18030");
  if (gb !== null && looksLikeChinese(gb)) return gb;

  return new TextDecoder("windows-1252").decode(bytes);
}

function hasPrefix(bytes: Uint8Array, prefix: number[]): boolean {
  return (
    bytes.length >= prefix.length &&
    prefix.every((byte, index) => bytes[index] === byte)
  );
}

function tryDecode(bytes: Uint8Array, encoding: string): string | null {
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** True when a GB18030 decode looks like real Chinese text rather than mojibake */
function looksLikeChinese(text: string): boolean {
  let cjk = 0;
  let visible = 0;
  for (const char of text) {
    if (/\s/.test(char)) continue;
    visible += 1;
    if (/[\u3400-\u4dbf\u4e00-\u9fff]/.test(char)) cjk += 1;
  }
  return visible > 0 && cjk / visible >= 0.15;
}

/** Normalize line endings, strip zero-width characters and tidy blank lines */
export function normalizeText(text: string): string {
  return text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\u00A0/g, " ")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
