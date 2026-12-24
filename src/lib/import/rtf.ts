import { normalizeText } from "./decode";

/** Control words whose groups should be skipped entirely (tables, metadata, images, …) */
const SKIPPED_DESTINATIONS = new Set([
  "fonttbl",
  "colortbl",
  "stylesheet",
  "info",
  "pict",
  "object",
  "objdata",
  "objclass",
  "header",
  "headerl",
  "headerr",
  "headerf",
  "footer",
  "footerl",
  "footerr",
  "footerf",
  "footnote",
  "listtable",
  "listoverridetable",
  "revtbl",
  "rsidtbl",
  "generator",
  "filetbl",
  "thesarus",
  "themedata",
  "colorschememapping",
  "latentstyles",
  "datastore",
  "xmlnstbl",
  "mmathPr",
  "fldinst",
  "listtext",
  "pn",
  "pntext",
  "nonshppict",
  "shppict",
  "shpinst",
  "operator",
  "author",
  "company",
  "creatim",
  "revtim",
  "printim",
  "buptim",
  "comment",
  "category",
  "keywords",
  "subject",
  "doccomm",
  "hlinkbase",
  "datafield",
  "bkmkstart",
  "bkmkend",
]);

/** Control words that produce visible text */
const SPECIAL_CHARS: Record<string, string> = {
  par: "\n",
  line: "\n",
  sect: "\n",
  page: "\n",
  row: "\n",
  tab: "\t",
  cell: "\t",
  emdash: "—",
  endash: "–",
  lquote: "‘",
  rquote: "’",
  ldblquote: "“",
  rdblquote: "”",
  bullet: "•",
  emspace: " ",
  enspace: " ",
  qmspace: " ",
};

/** RTF \ansicpg code pages → TextDecoder labels */
const CODE_PAGES: Record<number, string> = {
  874: "windows-874",
  932: "shift_jis",
  936: "gb18030",
  949: "euc-kr",
  950: "big5",
  1250: "windows-1250",
  1251: "windows-1251",
  1252: "windows-1252",
  1253: "windows-1253",
  1254: "windows-1254",
  1255: "windows-1255",
  1256: "windows-1256",
  1257: "windows-1257",
  1258: "windows-1258",
  10000: "macintosh",
  20866: "koi8-r",
  21866: "koi8-u",
  65001: "utf-8",
};

function isAsciiLetter(byte: number): boolean {
  return (byte >= 0x41 && byte <= 0x5a) || (byte >= 0x61 && byte <= 0x7a);
}

function isAsciiDigit(byte: number): boolean {
  return byte >= 0x30 && byte <= 0x39;
}

function asciiSlice(bytes: Uint8Array, start: number, end: number): string {
  let out = "";
  for (let index = start; index < end; index++) {
    out += String.fromCharCode(bytes[index]);
  }
  return out;
}

function detectCodePage(bytes: Uint8Array): string {
  const limit = Math.min(bytes.length, 8192);
  const match = /\\ansicpg(\d+)/.exec(asciiSlice(bytes, 0, limit));
  if (!match) return "windows-1252";
  return CODE_PAGES[Number(match[1])] ?? "windows-1252";
}

/**
 * Extract plain text from an RTF document. The file is walked byte by byte:
 * `\'hh` escapes are buffered and decoded with the document's code page
 * (so GBK/Big5/Shift_JIS documents come out right), `\uN` escapes become
 * Unicode characters, and formatting tables / destinations are skipped.
 */
export function parseRtf(bytes: Uint8Array): string {
  const decoder = new TextDecoder(detectCodePage(bytes));
  let text = "";
  let pending: number[] = [];

  const flushBytes = () => {
    if (pending.length === 0) return;
    text += decoder.decode(new Uint8Array(pending));
    pending = [];
  };
  const pushChar = (char: string) => {
    flushBytes();
    text += char;
  };

  const groups: { skipping: boolean; ucSkip: number }[] = [
    { skipping: false, ucSkip: 1 },
  ];
  let skipFallback = 0;
  let i = 0;
  const length = bytes.length;

  while (i < length) {
    const group = groups[groups.length - 1];
    const byte = bytes[i];

    if (byte === 0x7b /* { */) {
      i += 1;
      let skipping = group.skipping;
      if (!skipping) {
        const lookahead = asciiSlice(bytes, i, Math.min(length, i + 64));
        if (lookahead.startsWith("\\*")) {
          skipping = true;
        } else {
          const destination = /^\\([a-zA-Z]+)/.exec(lookahead);
          if (destination && SKIPPED_DESTINATIONS.has(destination[1])) {
            skipping = true;
          }
        }
      }
      groups.push({ skipping, ucSkip: group.ucSkip });
      continue;
    }

    if (byte === 0x7d /* } */) {
      i += 1;
      if (groups.length > 1) groups.pop();
      continue;
    }

    if (skipFallback > 0 && !group.skipping) {
      // Skip the fallback representation that follows a \uN escape
      if (byte === 0x5c /* \ */ && bytes[i + 1] === 0x27 /* ' */) {
        i += 4;
      } else if (byte === 0x5c) {
        i += 2;
      } else {
        i += 1;
      }
      skipFallback -= 1;
      continue;
    }

    if (byte === 0x5c /* \ */) {
      const next = bytes[i + 1];
      if (next === undefined) {
        i += 1;
        continue;
      }

      if (isAsciiLetter(next)) {
        // Control word: \word[-]?[digits][ ]
        let j = i + 1;
        while (j < length && isAsciiLetter(bytes[j])) j += 1;
        const word = asciiSlice(bytes, i + 1, j);
        let param: number | null = null;
        let k = j;
        if (k < length && (bytes[k] === 0x2d || isAsciiDigit(bytes[k]))) {
          let m = bytes[k] === 0x2d ? k + 1 : k;
          const digitsStart = m;
          while (m < length && isAsciiDigit(bytes[m])) m += 1;
          if (m > digitsStart) {
            param = parseInt(asciiSlice(bytes, k, m), 10);
            k = m;
          }
        }
        // A single space after a control word is a delimiter, not text
        if (bytes[k] === 0x20) k += 1;
        i = k;

        if (group.skipping) {
          if (word === "bin" && param && param > 0) i += param;
          continue;
        }
        if (word === "bin") {
          if (param && param > 0) i += param;
          continue;
        }
        if (word === "u" && param !== null) {
          const code = param < 0 ? param + 65536 : param;
          if (code >= 0 && code <= 0xffff) pushChar(String.fromCharCode(code));
          skipFallback = group.ucSkip;
          continue;
        }
        if (word === "uc" && param !== null) {
          group.ucSkip = Math.max(0, param);
          continue;
        }
        const special = SPECIAL_CHARS[word];
        if (special !== undefined) pushChar(special);
        continue;
      }

      // Control symbols
      if (next === 0x27 /* ' */) {
        const hex = asciiSlice(bytes, i + 2, i + 4);
        if (/^[0-9a-fA-F]{2}$/.test(hex)) {
          if (!group.skipping) pending.push(parseInt(hex, 16));
          i += 4;
          continue;
        }
        i += 2;
        continue;
      }
      if (next === 0x5c || next === 0x7b || next === 0x7d /* \\ \{ \} */) {
        if (!group.skipping) pushChar(String.fromCharCode(next));
        i += 2;
        continue;
      }
      if (next === 0x7e /* ~ non-breaking space */) {
        if (!group.skipping) pushChar(" ");
        i += 2;
        continue;
      }
      if (next === 0x5f /* _ non-breaking hyphen */) {
        if (!group.skipping) pushChar("-");
        i += 2;
        continue;
      }
      if (next === 0x2d /* - optional hyphen */) {
        i += 2;
        continue;
      }
      if (next === 0x0d || next === 0x0a) {
        // \<newline> is equivalent to \par
        if (!group.skipping) pushChar("\n");
        i += next === 0x0d && bytes[i + 2] === 0x0a ? 3 : 2;
        continue;
      }
      // Any other control symbol produces no text
      i += 2;
      continue;
    }

    if (byte === 0x0d || byte === 0x0a) {
      i += 1;
      continue;
    }
    if (group.skipping) {
      i += 1;
      continue;
    }
    if (byte >= 0x80) {
      // Raw 8-bit character; decoded with the document code page
      pending.push(byte);
      i += 1;
      continue;
    }
    flushBytes();
    text += String.fromCharCode(byte);
    i += 1;
  }

  flushBytes();
  return normalizeText(text);
}
