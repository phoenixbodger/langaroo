# Langaroo 🦘

A local-first language learning app that deploys as a static site on GitHub
Pages. Add articles, read them with phonetics and spoken word-by-word
highlighting, grow vocabulary with spaced repetition, keep references, and
practice with grammar lessons, AI conversation and reading comprehension.

Everything runs in the browser: **no backend**, data stays in IndexedDB, and AI
features call an OpenAI-compatible endpoint the user configures
(OpenAI, OpenRouter, local Ollama or llama.cpp).

## Features

- **Articles** — add/edit/delete Markdown articles per language, with tags,
  search and language filtering. Import articles straight from **PDF, TXT,
  Markdown, HTML, RTF, DOCX, ODT or EPUB** files: drag and drop or pick files
  on the Articles page, review the detected titles and languages, then save
  (or open in the editor). Text is extracted on this device and never uploaded.
  An optional translation field can hold your own translation of the article.
- **Reader** — plays the article aloud with the Web Speech API, highlights the
  word being spoken, supports per-sentence playback, speed/voice selection,
  and shows phonetics (inline or ruby) for all 12 languages. A translation
  toggle shows each sentence translated into a target language with AI
  (cached locally per sentence), the browser's built-in on-device translator
  (Chrome), or uses the article's manual translation. The source language
  (defaults to the article language) and target language (defaults to English)
  are selectable in the reader toolbar and Settings. Hovering a word shows its
  translation in a tooltip; clicking a word opens the save dialog with the
  definition, phonetics, and context sentence prefilled. Chinese can be shown
  in Simplified or Traditional characters (or exactly as written); the same
  setting applies to the vocabulary lists and flashcards, and never modifies
  the saved text. A built-in sample sentence per language lets you try the
  reader without adding an article.
- **Vocabulary** — lists, words with auto-suggested phonetics, flashcards and
  SM-2 spaced repetition study sessions.
- **References** — built-in pronunciation + grammar guides for every language
  and general IPA/study references, plus your own Markdown notes.
- **Lessons**
  - **Grammar** — built-in interactive lessons for each language and
    AI-generated exercise sets on any topic.
  - **AI Chat** — streaming tutor conversations with scenarios (free talk,
    restaurant, directions, grammar questions, daily life).
  - **Reading comprehension** — AI-generated multiple-choice and short-answer
    questions about your articles, with AI grading and feedback. Quizzes are
    saved and can be reviewed, retaken or deleted.
- **Backup & restore** — export all articles, vocabulary, notes, chats, quizzes
  and progress to a JSON file from Settings and merge a backup back in.
- **PWA** — installable, offline-first (service worker + runtime caching),
  with an offline fallback page and install prompt.

## Languages

Chinese, Japanese, Korean, Arabic, Hindi, Greek, Russian, Ukrainian, French,
Italian, Spanish, Portuguese.

| Language | Phonetics | Library / method |
| --- | --- | --- |
| Chinese | Pinyin (per word) | `pinyin-pro` + `Intl.Segmenter` word segmentation; `opencc-js` for Simplified ↔ Traditional display |
| Japanese | Furigana | `kuroshiro-analyzer-kuromoji` (dictionary served from `/dict`) |
| Korean | Romanization | Unicode syllable decomposition + RR tables |
| Arabic | Transliteration | character table |
| Hindi | IAST | Devanagari transliteration rules |
| Greek | Romanization | digraph + letter table |
| Russian / Ukrainian | Transliteration | Cyrillic tables |
| French / Italian / Spanish / Portuguese | IPA (approximate) | rule-based G2P |

## Tech stack

- Next.js 14 (App Router, static export) + React 18 + TypeScript
- Tailwind CSS + shadcn/ui (Radix)
- Dexie (IndexedDB) for all data
- Zustand (persisted settings) + next-themes
- Web Speech API for TTS and word boundary events
- `next-pwa` service worker + `workbox-window` registration
- `marked` + `DOMPurify` for Markdown rendering

## Getting started

```bash
npm install        # also copies the kuromoji dictionary and pdf.js assets into public/
npm run dev        # http://localhost:3000
npm run build      # static export into ./out
npm run typecheck
npm run lint
npm test           # vitest unit tests
```

Node 20+ recommended.

### Testing

`npm test` runs the vitest suite (`src/**/*.test.ts`): the SM-2 scheduler, the
phonetics providers for every language, the AI response parsers, the text
utilities (markdown stripping, sentence splitting, word segmentation) and the
article import parsers (text encoding detection, HTML/RTF/PDF/DOCX/ODT/EPUB
extraction, language guessing).

`npm run generate:icons` regenerates the PNG PWA icons from
`scripts/generate-icons.mjs` (dependency-free PNG encoder).

### Connecting the AI

Open **Settings → AI provider** and pick one:

| Provider | Base URL | Notes |
| --- | --- | --- |
| OpenRouter | `https://openrouter.ai/api/v1` | API key required |
| OpenAI | `https://api.openai.com/v1` | API key required |
| Ollama | `http://localhost:11434/v1` | start with `OLLAMA_ORIGINS=* ollama serve` so the browser can call it |
| llama.cpp | `http://localhost:8080/v1` | `llama-server` exposes the OpenAI-compatible endpoint |
| Custom | any OpenAI-compatible URL | optional key |

The key and endpoint are stored in `localStorage` on your device and only sent
to that endpoint.

## Deploying to GitHub Pages

1. Push the repository to GitHub (branch `main`).
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. The workflow in `.github/workflows/deploy.yml` builds with
   `NEXT_PUBLIC_BASE_PATH=/<repo-name>` and deploys `./out`.
4. Your app appears at `https://<user>.github.io/<repo-name>/`.

If you deploy to a user/organization site (`<user>.github.io`) or a custom
domain, remove the `NEXT_PUBLIC_BASE_PATH` env from the workflow.

Pull requests run typecheck, lint, tests and a build via
`.github/workflows/ci.yml`.

## Project structure

```
src/
  app/                     Routes: /, /articles, /reader, /vocabulary, /references,
                           /lessons/{grammar,chat,comprehension}, /settings, /offline
  components/
    layout/                Sidebar, header, language selector, theme toggle, install button
    articles/              Article cards, markdown editor dialog, file import dialog
    reader/                ReaderView, SentenceView, controls, add-word dialog, picker
    vocabulary/            Lists, word form/row, flashcards, SRS study session
    references/            Reference cards, form, detail
    lessons/               ExercisePlayer (grammar exercises)
    markdown/              Sanitized Markdown renderer
    ui/                    shadcn/ui primitives
  lib/
    db/                    Dexie schema, repositories and JSON backup/restore
    import/                On-device article import: PDF (pdf.js), TXT/MD, HTML, RTF, DOCX, ODT, EPUB
    phonetics/             12 language providers + safe engine with identity fallback
    ai/                    OpenAI-compatible client, prompts, JSON parsing
    lessons/, references/  Built-in grammar lessons and reference content
    pwa/, tts/, text.ts    Service worker, speech helpers, sentence/word segmentation
  hooks/                   useArticles, useVocabulary, useReferences, useTTS, useVoices, …
  stores/                  Persisted settings, PWA install, connectivity/queue
  types/                   Shared TypeScript types
scripts/copy-kuromoji-dict.mjs   Copies kuromoji dict into public/dict (postinstall/prebuild)
scripts/copy-pdf-assets.mjs      Copies the pdf.js worker, CMaps and fonts into public/pdfjs
scripts/generate-icons.mjs       Regenerates the PNG PWA icons (npm run generate:icons)
```

## Notes & limitations

- Phonetics for French, Italian, Spanish, Portuguese are rule-based
  approximations, not a full phonemizer; treat them as a learning aid.
- Chinese is segmented into words with `Intl.Segmenter`, so pinyin,
  highlighting and click-to-save work on words/phrases (e.g. 语言, 钥匙)
  instead of single characters. Browsers without `Intl.Segmenter` fall back
  to per-character pinyin.
- Word highlighting relies on `SpeechSynthesis` boundary events (best in
  Chromium and Firefox); elsewhere sentence-level highlighting is used.
- The Japanese furigana provider downloads the kuromoji dictionary (~few MB)
  the first time it is used; if loading fails the reader falls back to plain
  text.
- AI features require network access to your configured endpoint; all other
  features work offline. Reader translations are cached in IndexedDB, and a
  manual translation saved on the article works without AI at all. Optional
  on-device translation uses the browser's built-in `Translator` API (Chrome,
  feature-detected): each language pair downloads its model once while online
  and then works offline.
- Article import runs entirely in the browser. PDFs need a text layer (scanned
  PDFs are not OCR'd) and must not be password-protected; DRM-protected EPUBs
  are not supported. PDF words, lines and paragraphs are rebuilt from text
  positions, so complex layouts (multi-column pages, tables) are flattened and
  heuristics decide where lines wrap and paragraphs end. Formatting, images and
  tables in RTF/DOCX/ODT/HTML are flattened to text, and an EPUB book becomes
  one article with all of its chapters. Files are capped at 25 MB, PDFs at 300
  pages and 2 million characters, and the extracted text is saved into
  IndexedDB with the rest of the article.
- PDF import loads pdf.js (a separate ~330 kB bundle) the first time it is
  used; the worker, CMaps and standard fonts are served from `/pdfjs` (copied
  from `node_modules` at install/build) and cached by the service worker, so
  later imports work offline.
- Data is per-browser. Clearing site data removes everything.
