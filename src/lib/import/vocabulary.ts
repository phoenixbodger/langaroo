import type { LanguageCode } from "@/types";
import { decodeText, normalizeText } from "./decode";
import { guessLanguage } from "./language";

export type VocabularyImportErrorCode =
  | "unsupported"
  | "too-large"
  | "parse-failed"
  | "no-words";

/** A vocabulary import failure with a code and a user-readable message */
export class VocabularyImportError extends Error {
  readonly code: VocabularyImportErrorCode;

  constructor(code: VocabularyImportErrorCode, message: string) {
    super(message);
    this.name = "VocabularyImportError";
    this.code = code;
  }
}

export type VocabularyImportFormat = "csv" | "tsv" | "txt" | "md" | "json";

export interface VocabularyImportFormatDef {
  format: VocabularyImportFormat;
  label: string;
  extensions: string[];
  mimeTypes: string[];
}

export const VOCABULARY_IMPORT_FORMATS: VocabularyImportFormatDef[] = [
  {
    format: "csv",
    label: "CSV",
    extensions: [".csv"],
    mimeTypes: ["text/csv", "application/csv"],
  },
  {
    format: "tsv",
    label: "TSV",
    extensions: [".tsv", ".tab"],
    mimeTypes: ["text/tab-separated-values"],
  },
  {
    format: "txt",
    label: "TXT",
    extensions: [".txt"],
    mimeTypes: ["text/plain"],
  },
  {
    format: "md",
    label: "Markdown",
    extensions: [".md", ".markdown"],
    mimeTypes: ["text/markdown", "text/x-markdown"],
  },
  {
    format: "json",
    label: "JSON",
    extensions: [".json"],
    mimeTypes: ["application/json"],
  },
];

/** Human list of supported formats, e.g. "CSV, TSV, TXT, Markdown or JSON" */
export const VOCABULARY_IMPORT_FORMAT_LIST = `${
  VOCABULARY_IMPORT_FORMATS.slice(0, -1)
    .map((entry) => entry.label)
    .join(", ")
} or ${VOCABULARY_IMPORT_FORMATS[VOCABULARY_IMPORT_FORMATS.length - 1].label}`;

/** Value for an <input type="file" accept="…"> attribute */
export const VOCABULARY_IMPORT_ACCEPT = Array.from(
  new Set(
    VOCABULARY_IMPORT_FORMATS.flatMap((entry) => [
      ...entry.extensions,
      ...entry.mimeTypes,
    ])
  )
).join(",");

export const MAX_VOCABULARY_FILE_BYTES = 5 * 1024 * 1024;

/** One word parsed from an uploaded file */
export interface ImportedVocabularyWord {
  term: string;
  definition: string;
  phonetics?: string;
  example?: string;
  exampleTranslation?: string;
  notes?: string;
  tags: string[];
}

export interface ParsedVocabularyFile {
  /** Original file name, e.g. "JLPT_N5.csv" */
  sourceName: string;
  format: VocabularyImportFormat;
  words: ImportedVocabularyWord[];
  /** Rows/lines skipped because they had no word or repeated an earlier one */
  skipped: number;
  /** Language detected from the words, or null when it can't be told */
  language: LanguageCode | null;
}

/** The parts of a File the importer needs (lets tests pass any File-like object) */
export type VocabularyFileLike = Pick<File, "name" | "size" | "arrayBuffer"> & {
  type?: string;
};

/** Detect the file format from the extension, then from the MIME type */
export function detectVocabularyFormat(
  fileName: string,
  mimeType = ""
): VocabularyImportFormat | null {
  const lower = fileName.toLowerCase();
  const extension = lower.includes(".")
    ? lower.slice(lower.lastIndexOf("."))
    : "";
  for (const entry of VOCABULARY_IMPORT_FORMATS) {
    if (entry.extensions.includes(extension)) return entry.format;
  }
  const mime = mimeType.split(";")[0].trim().toLowerCase();
  if (!mime) return null;
  for (const entry of VOCABULARY_IMPORT_FORMATS) {
    if (entry.mimeTypes.includes(mime)) return entry.format;
  }
  return null;
}

/** Derive a readable list name from an uploaded file name */
export function listNameFromFileName(fileName: string): string {
  const withoutExtension = fileName.replace(/\.[^.\\/]+$/, "");
  const cleaned = withoutExtension
    .replace(/_+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || "Imported vocabulary";
}

/* ----------------------------- Parsing -------------------------------- */

type FieldKey =
  | "term"
  | "definition"
  | "phonetics"
  | "example"
  | "exampleTranslation"
  | "notes"
  | "tags";

interface WordParseResult {
  words: ImportedVocabularyWord[];
  skipped: number;
}

type Delimiter = "," | ";" | "\t" | "|";

/** Column order assumed when a delimited file has no header row */
const POSITIONAL_FIELDS: FieldKey[] = [
  "term",
  "definition",
  "phonetics",
  "example",
  "exampleTranslation",
  "notes",
  "tags",
];

/** Accepted column/field names (normalized: lowercase, no spaces or punctuation) */
const FIELD_ALIASES: Record<FieldKey, string[]> = {
  term: ["word", "term", "front", "expression", "vocabulary", "headword", "phrase", "entry"],
  definition: ["definition", "meaning", "translation", "back", "gloss"],
  phonetics: [
    "phonetics",
    "phonetic",
    "ipa",
    "reading",
    "pinyin",
    "pronunciation",
    "furigana",
    "romanization",
    "transliteration",
  ],
  example: ["example", "examplesentence", "sentence", "samplesentence", "context"],
  exampleTranslation: ["exampletranslation", "sentencetranslation", "examplemeaning"],
  notes: ["notes", "note", "comment", "comments", "mnemonic"],
  tags: ["tags", "tag", "labels", "label"],
};

const ALIAS_TO_FIELD = new Map<string, FieldKey>();
for (const field of POSITIONAL_FIELDS) {
  for (const alias of FIELD_ALIASES[field]) ALIAS_TO_FIELD.set(alias, field);
}

function normalizeKey(key: string): string {
  return key.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

function fieldForKey(key: string): FieldKey | null {
  return ALIAS_TO_FIELD.get(normalizeKey(key)) ?? null;
}

function countUnquoted(line: string, delimiter: Delimiter): number {
  let inQuotes = false;
  let count = 0;
  for (const char of line) {
    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes && char === delimiter) count += 1;
  }
  return count;
}

/** Pick the delimiter with the most occurrences on the first non-empty line */
function detectDelimiter(text: string): Delimiter {
  const line = text.split("\n").find((entry) => entry.trim().length > 0) ?? "";
  const candidates: Delimiter[] = [",", ";", "\t", "|"];
  let best: Delimiter = ",";
  let bestCount = 0;
  for (const candidate of candidates) {
    const count = countUnquoted(line, candidate);
    if (count > bestCount) {
      best = candidate;
      bestCount = count;
    }
  }
  return best;
}

/** Split delimited text (CSV/TSV) into rows, honouring quoted fields */
function parseDelimitedRows(text: string, delimiter: Delimiter): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let index = 0;

  const endRow = () => {
    row.push(field);
    rows.push(row);
    row = [];
    field = "";
  };

  while (index < text.length) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 2;
          continue;
        }
        inQuotes = false;
        index += 1;
        continue;
      }
      field += char;
      index += 1;
      continue;
    }
    if (char === '"' && field.length === 0) {
      inQuotes = true;
      index += 1;
      continue;
    }
    if (char === delimiter) {
      row.push(field);
      field = "";
      index += 1;
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      endRow();
      index += 1;
      continue;
    }
    field += char;
    index += 1;
  }

  if (field.length > 0 || row.length > 0) endRow();
  return rows;
}

function parseTagsCell(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/[,;]/)
        .map((tag) => tag.trim())
        .filter(Boolean)
    )
  );
}

function cleanText(value: string | undefined): string | undefined {
  const trimmed = (value ?? "").trim();
  return trimmed || undefined;
}

function wordFromRecord(
  record: Partial<Record<FieldKey, string>>,
  seen: Set<string>
): ImportedVocabularyWord | null {
  const term = (record.term ?? "").replace(/\s+/g, " ").trim();
  if (!term) return null;
  const key = term.toLowerCase();
  if (seen.has(key)) return null;
  seen.add(key);
  return {
    term,
    definition: (record.definition ?? "").trim(),
    phonetics: cleanText(record.phonetics),
    example: cleanText(record.example),
    exampleTranslation: cleanText(record.exampleTranslation),
    notes: cleanText(record.notes),
    tags: parseTagsCell(record.tags ?? ""),
  };
}

function positionalColumns(): Partial<Record<FieldKey, number>> {
  const columns: Partial<Record<FieldKey, number>> = {};
  POSITIONAL_FIELDS.forEach((field, index) => {
    columns[field] = index;
  });
  return columns;
}

/**
 * Map header cells to word fields. Returns null when the row has no column
 * that names the word itself, so the row is treated as data instead.
 */
function headerColumns(row: string[]): Partial<Record<FieldKey, number>> | null {
  const columns: Partial<Record<FieldKey, number>> = {};
  let hasTerm = false;
  row.forEach((cell, index) => {
    const field = fieldForKey(cell);
    if (!field || columns[field] !== undefined) return;
    columns[field] = index;
    if (field === "term") hasTerm = true;
  });
  return hasTerm ? columns : null;
}

function parseDelimitedWords(
  text: string,
  delimiter: Delimiter
): WordParseResult {
  const rows = parseDelimitedRows(text, delimiter).filter((row) =>
    row.some((cell) => cell.trim().length > 0)
  );
  if (rows.length === 0) return { words: [], skipped: 0 };

  let start = 0;
  let columns = positionalColumns();
  const header = headerColumns(rows[0]);
  if (header) {
    columns = header;
    start = 1;
  }

  const seen = new Set<string>();
  const words: ImportedVocabularyWord[] = [];
  let skipped = 0;
  for (let index = start; index < rows.length; index++) {
    const row = rows[index];
    const record: Partial<Record<FieldKey, string>> = {};
    for (const field of POSITIONAL_FIELDS) {
      const column = columns[field];
      if (column !== undefined) record[field] = row[column] ?? "";
    }
    const word = wordFromRecord(record, seen);
    if (word) words.push(word);
    else skipped += 1;
  }
  return { words, skipped };
}

/** Split a plain-text line into the word and its definition */
function splitTermLine(line: string): [string, string] {
  const patterns: RegExp[] = [/\t+/, /\s+[-–—]\s+/, /\s+\|\s+/, /\s*[=:：]\s*/];
  for (const pattern of patterns) {
    const match = pattern.exec(line);
    if (match && match.index > 0) {
      const term = line.slice(0, match.index).trim();
      if (!term) continue;
      return [term, line.slice(match.index + match[0].length).trim()];
    }
  }
  return [line.trim(), ""];
}

function parseLineWords(text: string): WordParseResult {
  const seen = new Set<string>();
  const words: ImportedVocabularyWord[] = [];
  let skipped = 0;
  for (const rawLine of text.split("\n")) {
    let line = rawLine.trim();
    if (!line) continue;
    // Headings in Markdown/plain text are list titles, not words
    if (/^#+\s/.test(line)) continue;
    line = line
      .replace(/^[-*+•]\s+/, "")
      .replace(/^\d+[.)]\s+/, "")
      .trim();
    if (!line) continue;
    const [term, definition] = splitTermLine(line);
    const word = wordFromRecord({ term, definition }, seen);
    if (word) words.push(word);
    else skipped += 1;
  }
  return { words, skipped };
}

function parseTextWords(text: string): WordParseResult {
  const firstLine =
    text.split("\n").find((entry) => entry.trim().length > 0) ?? "";
  // Tab-separated text files (e.g. exported from other tools) use the TSV parser
  if (firstLine.includes("\t")) return parseDelimitedWords(text, "\t");
  return parseLineWords(text);
}

function parseJsonWords(text: string, fileName: string): WordParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new VocabularyImportError(
      "parse-failed",
      `“${fileName}” is not valid JSON.`
    );
  }
  if (
    parsed &&
    typeof parsed === "object" &&
    !Array.isArray(parsed) &&
    (parsed as Record<string, unknown>).app === "langaroo"
  ) {
    throw new VocabularyImportError(
      "parse-failed",
      `“${fileName}” is a Langaroo backup, not a vocabulary list. Restore it in Settings → Import backup instead.`
    );
  }

  let list: unknown[] | null = null;
  if (Array.isArray(parsed)) {
    list = parsed;
  } else if (parsed && typeof parsed === "object") {
    const record = parsed as Record<string, unknown>;
    for (const key of ["words", "vocabulary", "items", "terms"]) {
      if (Array.isArray(record[key])) {
        list = record[key] as unknown[];
        break;
      }
    }
  }
  if (!list) {
    throw new VocabularyImportError(
      "parse-failed",
      `“${fileName}” does not contain a word list. Use a JSON array of words or {"words": [...]}.`
    );
  }

  const seen = new Set<string>();
  const words: ImportedVocabularyWord[] = [];
  let skipped = 0;
  for (const item of list) {
    const record: Partial<Record<FieldKey, string>> = {};
    if (typeof item === "string" || typeof item === "number") {
      record.term = String(item);
    } else if (item && typeof item === "object") {
      for (const [key, value] of Object.entries(
        item as Record<string, unknown>
      )) {
        const field = fieldForKey(key);
        if (!field) continue;
        if (field === "tags" && Array.isArray(value)) {
          record.tags = value
            .filter(
              (tag): tag is string | number =>
                typeof tag === "string" || typeof tag === "number"
            )
            .map(String)
            .join(",");
        } else if (typeof value === "string" || typeof value === "number") {
          record[field] = String(value);
        }
      }
    } else {
      skipped += 1;
      continue;
    }
    const word = wordFromRecord(record, seen);
    if (word) words.push(word);
    else skipped += 1;
  }
  return { words, skipped };
}

/**
 * Parse an uploaded vocabulary list file. Everything happens on this device;
 * nothing is sent to a server. Throws VocabularyImportError with a
 * user-readable message when the file can't be imported.
 */
export async function parseVocabularyFile(
  file: VocabularyFileLike
): Promise<ParsedVocabularyFile> {
  const format = detectVocabularyFormat(file.name, file.type ?? "");
  if (!format) {
    throw new VocabularyImportError(
      "unsupported",
      `“${file.name}” is not a supported file type. Use ${VOCABULARY_IMPORT_FORMAT_LIST}.`
    );
  }
  if (file.size > MAX_VOCABULARY_FILE_BYTES) {
    const limitMb = Math.round(MAX_VOCABULARY_FILE_BYTES / (1024 * 1024));
    throw new VocabularyImportError(
      "too-large",
      `“${file.name}” is larger than ${limitMb} MB.`
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const text = normalizeText(decodeText(bytes));

  let result: WordParseResult = { words: [], skipped: 0 };
  try {
    switch (format) {
      case "csv":
        result = parseDelimitedWords(text, detectDelimiter(text));
        break;
      case "tsv":
        result = parseDelimitedWords(text, "\t");
        break;
      case "txt":
      case "md":
        result = parseTextWords(text);
        break;
      case "json":
        result = parseJsonWords(text, file.name);
        break;
    }
  } catch (error) {
    if (error instanceof VocabularyImportError) throw error;
    console.error("Vocabulary import failed", error);
    throw new VocabularyImportError(
      "parse-failed",
      `“${file.name}” could not be read. It may be damaged or in an unexpected format.`
    );
  }

  if (result.words.length === 0) {
    throw new VocabularyImportError(
      "no-words",
      `No vocabulary words were found in “${file.name}”. Check that each row starts with a word.`
    );
  }

  return {
    sourceName: file.name,
    format,
    words: result.words,
    skipped: result.skipped,
    language: guessLanguage(result.words.map((word) => word.term).join(" ")),
  };
}

