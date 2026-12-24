/**
 * Clean a title taken from file metadata (PDF info, OOXML core properties,
 * EPUB/ODT metadata). Returns null when the value looks missing or unusable
 * so callers can fall back to the file name.
 */
export function cleanMetadataTitle(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/\s+/g, " ").trim();
  if (cleaned.length < 2 || cleaned.length > 200) return null;
  if (/\.(pdf|docx?|odt|epub|rtf|txt|md|html?)$/i.test(cleaned)) return null;
  if (/^(untitled|microsoft word|document\d*|slide\d*|presentation\d*)\b/i.test(cleaned)) {
    return null;
  }
  return cleaned;
}

/** Derive a human-readable title from an uploaded file name */
export function titleFromFileName(fileName: string): string {
  const withoutExtension = fileName.replace(/\.[^.\\/]+$/, "");
  const cleaned = withoutExtension
    .replace(/[_]+/g, " ")
    .replace(/\s*-\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || "Untitled article";
}
