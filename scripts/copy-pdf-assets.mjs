// Copies the pdf.js worker, CMaps and standard fonts into public/pdfjs so
// article import can run pdf.js in the browser and decode CJK PDFs
// (pdf.js fetches these files over HTTP at runtime).
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules", "pdfjs-dist");
const worker = join(source, "build", "pdf.worker.min.mjs");
const target = join(root, "public", "pdfjs");

if (!existsSync(worker)) {
  console.warn("[copy-pdf-assets] node_modules/pdfjs-dist not found; skipping.");
  process.exit(0);
}

mkdirSync(target, { recursive: true });
cpSync(worker, join(target, "pdf.worker.min.mjs"));

for (const dir of ["cmaps", "standard_fonts"]) {
  const from = join(source, dir);
  if (existsSync(from)) {
    cpSync(from, join(target, dir), { recursive: true });
  }
}

console.log(
  "[copy-pdf-assets] copied pdf.js worker, CMaps and standard fonts to public/pdfjs"
);
