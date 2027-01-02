import { getLanguage } from "@/lib/constants";
import type { LanguageCode, VocabularySentence } from "@/types";

/** File formats the practice sentence list can be exported as */
export type SentenceExportFormat = "csv" | "markdown" | "json";

export interface SentenceExportFormatDef {
  format: SentenceExportFormat;
  label: string;
  /** One-line hint shown in the export menu */
  description: string;
  extension: string;
  mimeType: string;
}

const FORMAT_DEFS: Record<SentenceExportFormat, SentenceExportFormatDef> = {
  csv: {
    format: "csv",
    label: "CSV",
    description: "Spreadsheet or flashcard app",
    extension: "csv",
    mimeType: "text/csv;charset=utf-8",
  },
  markdown: {
    format: "markdown",
    label: "Markdown",
    description: "Readable text with translations",
    extension: "md",
    mimeType: "text/markdown;charset=utf-8",
  },
  json: {
    format: "json",
    label: "JSON",
    description: "All fields, including the list words",
    extension: "json",
    mimeType: "application/json",
  },
};

/** Formats offered in the export menu, in display order */
export const SENTENCE_EXPORT_FORMATS: SentenceExportFormatDef[] =
  Object.values(FORMAT_DEFS);

/** What the export is about: the list it belongs to and the export date */
export interface SentenceExportMeta {
  listName: string;
  language: LanguageCode;
  date?: Date;
}

/** A ready-to-download file */
export interface SentenceExportFile {
  filename: string;
  mimeType: string;
  content: string;
}

/** `YYYY-MM-DD` stamp in local time, matching the backup file naming */
function dateStamp(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

/**
 * Make a list name safe for a file name: lowercase, accents stripped and
 * everything that is not a letter or digit collapsed to a single dash.
 */
export function sentenceExportSlug(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "vocabulary";
}

/** Escape one CSV field per RFC 4180 (quotes doubled, wrapped when needed) */
export function csvField(value: string): string {
  const text = value.replace(/\r\n?/g, "\n");
  if (/[",\n]/.test(text) || /^\s|\s$/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * CSV with a `sentence,translation,words` header. The list words used by the
 * sentence are joined with " | " so a word containing a comma stays readable.
 */
export function sentencesToCsv(sentences: VocabularySentence[]): string {
  const lines = ["sentence,translation,words"];
  for (const sentence of sentences) {
    lines.push(
      [
        csvField(sentence.text.trim()),
        csvField((sentence.translation ?? "").trim()),
        csvField(sentence.terms.join(" | ")),
      ].join(",")
    );
  }
  return `${lines.join("\r\n")}\r\n`;
}

/** Markdown numbered list with the translation under each sentence */
export function sentencesToMarkdown(
  sentences: VocabularySentence[],
  meta: SentenceExportMeta
): string {
  const language = getLanguage(meta.language);
  const date = meta.date ?? new Date();
  const count = sentences.length;
  const lines = [
    `# Practice sentences: ${meta.listName.trim() || "Vocabulary list"}`,
    "",
    `${language.name} (${language.nativeName}) · ${count} ${
      count === 1 ? "sentence" : "sentences"
    } · exported ${dateStamp(date)}`,
    "",
  ];
  sentences.forEach((sentence, index) => {
    lines.push(`${index + 1}. ${sentence.text.trim()}`);
    const translation = sentence.translation?.trim();
    if (translation) lines.push(`   — ${translation}`);
    lines.push("");
  });
  return lines.join("\n");
}

/** JSON with the list, its language and every sentence, translation and words */
export function sentencesToJson(
  sentences: VocabularySentence[],
  meta: SentenceExportMeta
): string {
  const date = meta.date ?? new Date();
  return JSON.stringify(
    {
      app: "langaroo",
      exportedAt: date.toISOString(),
      list: { name: meta.listName, language: meta.language },
      sentences: sentences.map((sentence) => ({
        text: sentence.text,
        translation: sentence.translation ?? "",
        words: sentence.terms,
      })),
    },
    null,
    2
  );
}

/**
 * Build the file for one export: `{list}-sentences-{date}.{ext}`. The text is
 * exported exactly as stored (the Chinese script setting only changes how it
 * is displayed). CSV gets a UTF-8 byte-order mark so spreadsheets read
 * accented and CJK text correctly.
 */
export function buildSentenceExport(
  sentences: VocabularySentence[],
  format: SentenceExportFormat,
  meta: SentenceExportMeta
): SentenceExportFile {
  const def = FORMAT_DEFS[format];
  const content =
    format === "csv"
      ? `\uFEFF${sentencesToCsv(sentences)}`
      : format === "markdown"
        ? sentencesToMarkdown(sentences, meta)
        : sentencesToJson(sentences, meta);
  const date = meta.date ?? new Date();
  return {
    filename: `${sentenceExportSlug(meta.listName)}-sentences-${dateStamp(
      date
    )}.${def.extension}`,
    mimeType: def.mimeType,
    content,
  };
}

/** Trigger a browser download of an exported sentence file */
export function downloadSentenceExport(file: SentenceExportFile): void {
  if (typeof document === "undefined") return;
  const blob = new Blob([file.content], { type: file.mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
