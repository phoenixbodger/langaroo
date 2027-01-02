# Langaroo 🦘

A local-first language learning app that deploys as a static site on GitHub
Pages. Add articles, read them with phonetics and spoken word-by-word
highlighting, grow vocabulary with spaced repetition, keep references, and
practice with grammar lessons, AI conversation and reading comprehension.

Everything runs in the browser: **no backend**, data stays in IndexedDB, and AI
features call an OpenAI-compatible endpoint the user configures
(Google Gemini, OpenAI, OpenRouter, local Ollama or llama.cpp). Speech and
translation can use Azure Speech and Azure Translator, with the browser's
built-in voices and on-device translator as offline fallbacks.

## Features

- **Articles** — add/edit/delete Markdown articles per language, with tags,
  search and language filtering. Import articles straight from **PDF, TXT,
  Markdown, HTML, RTF, DOCX, ODT or EPUB** files: drag and drop or pick files
  on the Articles page, review the detected titles and languages, then save
  (or open in the editor). Text is extracted on this device and never uploaded.
  An optional translation field can hold your own translation of the article.
- **Reader** — plays the article aloud with the Web Speech API or Azure
  Speech (neural voices, word-by-word highlighting). The toolbar's **Play
  article** button reads the whole article from the start (with pause, resume,
  stop and restart while it plays); hovering a sentence shows a play button
  that reads from that sentence to the end. Speed/voice selection, and shows
  phonetics (inline or ruby) for
  all 12 languages. A translation toggle shows each sentence translated into a
  target language with Azure Translator or AI (cached locally per sentence),
  the browser's built-in on-device translator (Chrome), or uses the article's
  manual translation. The source language
  (defaults to the article language) and target language (defaults to English)
  are selectable in the reader toolbar and Settings. Hovering a word shows its
  translation in a tooltip; clicking a word opens the save dialog with the
  definition, phonetics, and context sentence prefilled. Chinese can be shown
  in Simplified or Traditional characters (or exactly as written); the same
  setting applies to the vocabulary lists, flashcards and lessons (grammar,
  AI chat, reading comprehension and vocabulary games), and never modifies the
  saved text. A
  built-in sample sentence per language lets you try the
  reader without adding an article.
- **Vocabulary** — lists, words with auto-suggested phonetics, flashcards and
  SM-2 spaced repetition study sessions. A list's **Review** tab flips through
  all of its words as plain flashcards (nothing is scheduled or graded): pick
  whether the word or the definition is shown first, shuffle the deck, and
  move between cards with the buttons or the arrow keys. Import your own
  vocabulary lists from **CSV, TSV, TXT, Markdown or JSON** files: drag and
  drop (or pick) files on the Vocabulary page or inside a list, review the
  parsed words,
  then save each file as a new list or add its words to an existing list
  (duplicates are skipped). CSV/TSV columns are `word, definition, phonetics`
  with an optional header row (optional `example`, `example translation`,
  `notes` and `tags` columns are read too), plain text/Markdown uses one
  `word - definition` (or `word: definition`) entry per line, and JSON is an
  array of `{ "term", "definition", "phonetics" }` objects. AI can also write
  practice sentences from a list: a sentence may use several of its words,
  every word is used at least once (missing words are asked for again),
  sentences are saved with the list with their words highlighted and
  translated, and **Generate more sentences** adds new ones without dropping
  the stored ones. The sentence list can be saved with the **Export** button
  (in the list's Sentences tab and on the vocabulary game screen) as **CSV**
  (`sentence,translation,words`), **Markdown** or **JSON** — built on this
  device and named after the list, e.g.
  `la-llave-sentences-2027-01-01.csv`.
- **References** — built-in pronunciation + grammar guides for every language
  and general IPA/study references, plus your own Markdown notes.
- **Lessons**
  - **Grammar** — built-in interactive lessons for each language,
    AI-generated exercise sets on any topic, and grammar reviews of a chosen
    article: pick an article and the AI explains the grammar points used in
    the text (with quotes from it) and adds practice exercises. Generated
    fill-in-the-blank prompts always show a blank instead of the answer,
    translations accept any correct alternative, and free-text answers that
    don't match exactly are graded by the AI with feedback that points at the
    mistake and how to fix it (falling back to exact grading when no AI is
    available). Reviews are
    saved locally so they can be reopened, retaken or deleted, and each
    article card has a **Review grammar** shortcut that opens the grammar
    page and starts a review. Chinese lessons and reviews follow the
    Simplified/Traditional script setting (selectable on the page or in
    Settings → Chinese text).
  - **AI Chat** — streaming tutor conversations with scenarios (free talk,
    restaurant, directions, grammar questions, daily life).
  - **Reading comprehension** — AI-generated multiple-choice and short-answer
    questions about your articles, with AI grading and feedback. Quizzes are
    saved and can be reviewed, retaken or deleted. A target-language selector
    (default English, shared with the reader) translates each question, its
    options, the expected answer and the feedback, for one question or all at
    once.
  - **Vocabulary** — word games played with your vocabulary lists. Pick a
    list and choose a game: **Listen / Write** reads a word aloud (write its
    definition) or reads a definition aloud (write the word), with a hint
    button that turns the question into multiple choice built from the other
    words of the list; **Translate** quizzes the AI practice sentences of the
    list, either target language → translation target, translation target →
    target language, or a mixed round, and offers to generate the sentences on
    the spot when the list has none yet. Answers are checked locally and
    graded leniently by the AI (with feedback) when one is configured; Chinese
    lists follow the Simplified/Traditional script setting (selectable on the
    page or in Settings → Chinese text).
- **Backup & restore** — export all articles, vocabulary, notes, chats, quizzes,
  grammar reviews and progress to a JSON file from Settings and merge a backup
  back in.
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
| Google Gemini (default) | `https://generativelanguage.googleapis.com/v1beta/openai` | Google AI Studio key via the OpenAI-compatible endpoint; `gemini-3.5-flash-lite` (default: fastest, free tier) and `gemma-4-31b` (backup, retried automatically on 404/429/503 when the default is unavailable). `gemini-helium`, `gemini-4-neon` and `gemini-4-carbon` can be typed in as custom models (Helium is free tier with a tight 20 RPD limit; Neon and Carbon are paid only) |
| OpenRouter | `https://openrouter.ai/api/v1` | Bring your own OpenRouter key (not shared by this site) |
| OpenAI | `https://api.openai.com/v1` | API key required |
| Ollama | `http://localhost:11434/v1` | start with `OLLAMA_ORIGINS=* ollama serve` so the browser can call it |
| llama.cpp | `http://localhost:8080/v1` | `llama-server` exposes the OpenAI-compatible endpoint |
| Custom | any OpenAI-compatible URL | optional key |

The key and endpoint are stored in `localStorage` on your device and only sent
to that endpoint. **Settings → AI provider** has a **Test AI** button that sends
a one-line request with the current settings and shows `AI works (model)` or the
exact error (including a 404 hint when a model name is not available on the
endpoint), which makes a wrong model, key or URL easy to spot.

The AI provider is used for grammar exercises, article grammar reviews,
comprehension quizzes, tutor chat, vocabulary generation and the AI
translation fallback. **Settings →
Translation** chooses the
translation engine (Auto tries Azure Translator, then the AI provider, then
the on-device translator) and holds the Azure Translator key + region.
**Settings → Speech** picks the speech engine (Auto uses Azure Speech when
configured and online, otherwise the browser voices) and holds the Azure
Speech key + region. Speech and Translator keys are independent.

### Sharing keys with everyone

Langaroo has no backend, so a key baked into the build is visible to every
visitor in the deployed JavaScript bundle. To give every user working keys out
of the box, set these repository secrets (**Settings → Secrets and variables →
Actions**); the deploy workflow passes them to `npm run build`, which inlines
them into the static export:

| Secret / variable | Used for | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_GOOGLE_AI_API_KEY` | Lessons, chat, comprehension, vocabulary | Google AI Studio key; restrict it to the Generative Language API |
| `NEXT_PUBLIC_AZURE_SPEECH_KEY` | Azure Speech (TTS) | Speech resource key; free tier is ~0.5M chars/month |
| `NEXT_PUBLIC_AZURE_SPEECH_REGION` | Azure Speech region | `eastus` in the deploy workflow |
| `NEXT_PUBLIC_AZURE_TRANSLATOR_KEY` | Azure Translator | Translator resource key; free tier is ~2M chars/month |
| `NEXT_PUBLIC_AZURE_TRANSLATOR_REGION` | Azure Translator region | `canadaeast` by default in the deploy workflow; override with a repository variable |

The Azure region must match the resource's **Location** in the Azure portal. A
regional Translator key sent with another region's header (for example `eastus`
for a `canadaeast` resource) fails with `401 Unauthorized`. For a global
Translator resource leave the region empty (or `global`); the
`Ocp-Apim-Subscription-Region` header is then omitted. **Settings →
Translation** has a **Test Azure Translator** button (and **Settings → Speech**
a **Test Azure Speech** button) that shows the exact Azure error, plus a
**Clear** button to drop a personal key and fall back to the shared one.
Because `NEXT_PUBLIC_*` values are inlined at build time, changing a secret or
variable requires a new deploy run, and the service worker may need a reload
to pick up the new bundle.

For local development put the same names in `.env.local` (gitignored). A key
entered in Settings always wins over the shared key; the settings page shows
when a shared key is in use. Shared keys are never written to `localStorage`,
the shared AI key is only sent to `generativelanguage.googleapis.com`, and
Azure keys are only sent to Azure Translation / Azure Speech. Other AI
providers (OpenRouter, OpenAI, local Ollama/llama.cpp, custom) use the key the
user enters in Settings. Azure keys cannot be spend-capped per key, so use
dedicated resources and watch usage.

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
    vocabulary/            Lists, word form/row, flashcards, SRS study session, import dialog
    references/            Reference cards, form, detail
    lessons/               ExercisePlayer (grammar exercises)
    markdown/              Sanitized Markdown renderer
    ui/                    shadcn/ui primitives
  lib/
    db/                    Dexie schema, repositories and JSON backup/restore
    import/                On-device imports: articles (PDF via pdf.js, TXT/MD, HTML, RTF, DOCX, ODT, EPUB) and vocabulary lists (CSV/TSV/TXT/MD/JSON)
    phonetics/             12 language providers + safe engine with identity fallback
    ai/                    OpenAI-compatible client, prompts, JSON parsing
    lessons/, references/  Built-in grammar lessons and reference content
    pwa/, tts/, text.ts    Service worker, speech (browser + Azure Speech SDK), sentence/word segmentation
    translation/           Translation engine resolution, Azure Translator, on-device translator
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
- Azure Translator and Azure Speech need network access. Azure Translator is
  tried first in "Auto" translation when configured (a failed request falls
  back to the AI provider, then the on-device translator); Azure Speech keeps
  word-by-word highlighting through the Speech SDK and falls back to the
  browser voices if a request fails. The Speech SDK (~566 KB minified) is
  loaded on demand the first time Azure speech is used, so it does not slow
  down the initial page load. Text sent to Azure Translator, Azure Speech or
  an AI provider leaves the device; the browser voices and on-device translator
  keep everything local.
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
- Vocabulary import runs entirely in the browser. Files are capped at 5 MB;
  CSV/TSV files may use comma, semicolon, tab or pipe delimiters with quoted
  fields, and UTF-8/UTF-16/GBK/Windows-1252 encodings are decoded. XLSX files
  are not read directly (export your spreadsheet or deck as CSV/TSV first),
  phonetics are taken from the file and not generated during import, and a
  word repeated within a file or already in the target list is skipped.
- Data is per-browser. Clearing site data removes everything.
