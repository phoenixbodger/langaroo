import type { Reference } from "@/types";
import type { BuiltInSeed } from "./seed";
import { SPANISH_REFS } from "./es";
import { FRENCH_REFS } from "./fr";
import { ITALIAN_REFS } from "./it";
import { PORTUGUESE_REFS } from "./pt";
import { CHINESE_REFS } from "./zh";
import { JAPANESE_REFS } from "./ja";
import { KOREAN_REFS } from "./ko";
import { ARABIC_REFS } from "./ar";
import { HINDI_REFS } from "./hi";
import { GREEK_REFS } from "./el";
import { RUSSIAN_REFS } from "./ru";
import { UKRAINIAN_REFS } from "./uk";

const GENERAL_REFS: BuiltInSeed[] = [
  {
    language: "all",
    category: "other",
    title: "How to study with Langaroo",
    tags: ["study", "tips"],
    content: `## Recommended workflow

1. **Add an article** in \`Articles\` — a short news piece, story or dialogue in your target language.
2. **Read it in the \`Reader\`** — turn on phonetics, press **Play article** to hear the whole article, and follow the highlighted word as it is spoken.
3. **Save words you don't know** — click any word in the reader to add it to a vocabulary list with its context sentence.
4. **Review daily** — open \`Vocabulary\` and study the words due for review (spaced repetition, SM-2).
5. **Practice actively** — use \`Lessons\`: grammar exercises, AI conversation, and comprehension quizzes on your articles.

## Tips

- Short, frequent sessions beat long, rare ones.
- Read slightly above your level: aim to understand ~80% of words.
- Always learn words **in context** — the example sentence is part of the card.
- Use the speed slider (0.5×–1.75×) to slow speech down at first.`,
  },
  {
    language: "all",
    category: "pronunciation",
    title: "IPA quick reference",
    tags: ["ipa", "pronunciation"],
    content: `## Vowels

| Symbol | Example | Symbol | Example |
| --- | --- | --- | --- |
| a | Spanish *casa* | ɛ | French *père* |
| e | Spanish *mesa* | ɔ | Italian *notte* |
| i | Spanish *sí* | u | Spanish *luna* |
| o | Spanish *sol* | y | French *tu* |
| ə | English *about* | ø | French *deux* |
| ɑ̃ | French *an* | ɔ̃ | French *bon* |
| ɛ̃ | French *vin* | ɐ̃ | Portuguese *irmã* |

## Consonants

| Symbol | Sound | Example |
| --- | --- | --- |
| ʃ | sh | English *she* |
| ʒ | zh | French *jour* |
| tʃ | ch | Spanish *noche* |
| dʒ | j | Italian *giorno* |
| ɲ | ny | Spanish *español* |
| ʎ | lli | Italian *figlio* |
| ʝ | y-like | Spanish *llave* |
| ɾ | flap r | Spanish *pero* |
| r | trill r | Spanish *perro* |
| θ | th | Spanish *gracias* |
| ð | th (this) | Greek *δ* |
| x | kh | Spanish *jardín* |
| χ | loch-like | Greek *χ* |
| ŋ | ng | English *sing* |
| ʦ | ts | German *Zeit* |
| ʔ | glottal stop | Arabic *ء* |

## Modifiers

- ˈ stress on the following syllable — *ˈkasa*
- ː long vowel — *miːt*
- ̃ nasal vowel — *ɑ̃*`,
  },
];

const ALL_SEEDS: BuiltInSeed[] = [
  ...SPANISH_REFS,
  ...FRENCH_REFS,
  ...ITALIAN_REFS,
  ...PORTUGUESE_REFS,
  ...CHINESE_REFS,
  ...JAPANESE_REFS,
  ...KOREAN_REFS,
  ...ARABIC_REFS,
  ...HINDI_REFS,
  ...GREEK_REFS,
  ...RUSSIAN_REFS,
  ...UKRAINIAN_REFS,
  ...GENERAL_REFS,
];

/**
 * Built-in references are static data bundled with the app (always available
 * offline and updated with each release). User notes live in IndexedDB.
 */
export const BUILT_IN_REFERENCES: Reference[] = ALL_SEEDS.map((seed) => ({
  ...seed,
  id: `builtin-${seed.language}-${seed.category}`,
  isBuiltIn: true,
  createdAt: 0,
  updatedAt: 0,
}));

export function filterBuiltInReferences(
  language?: string
): Reference[] {
  if (!language || language === "all") return BUILT_IN_REFERENCES;
  return BUILT_IN_REFERENCES.filter(
    (ref) => ref.language === language || ref.language === "all"
  );
}
