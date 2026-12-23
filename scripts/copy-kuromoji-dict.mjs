// Copies the kuromoji dictionary into public/dict so the Japanese
// furigana provider can load it in the browser (kuromoji fetches these
// files over HTTP at runtime).
import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules", "kuromoji", "dict");
const target = join(root, "public", "dict");

if (!existsSync(source)) {
  console.warn("[copy-kuromoji-dict] node_modules/kuromoji/dict not found; skipping.");
  process.exit(0);
}

if (!existsSync(target)) mkdirSync(target, { recursive: true });

let copied = 0;
for (const file of readdirSync(source)) {
  if (!file.endsWith(".dat.gz")) continue;
  cpSync(join(source, file), join(target, file));
  copied += 1;
}

console.log(`[copy-kuromoji-dict] copied ${copied} dictionary files to public/dict`);
