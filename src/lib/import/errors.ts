export type ArticleImportErrorCode =
  | "unsupported"
  | "empty"
  | "password"
  | "scanned"
  | "too-large"
  | "parse-failed";

/** An article import failure with a code and a user-readable message */
export class ArticleImportError extends Error {
  readonly code: ArticleImportErrorCode;

  constructor(code: ArticleImportErrorCode, message: string) {
    super(message);
    this.name = "ArticleImportError";
    this.code = code;
  }
}
