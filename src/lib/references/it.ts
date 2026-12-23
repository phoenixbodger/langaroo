import type { BuiltInSeed } from "./seed";

export const ITALIAN_REFS: BuiltInSeed[] = [
  {
    language: "it",
    category: "pronunciation",
    title: "Italian: pronunciation guide",
    tags: ["pronunciation", "alphabet"],
    content: `## Key sounds

| Spelling | Sound | Example |
| --- | --- | --- |
| a, e, i, o, u | open, clear vowels | casa, sole |
| c + e/i | ch | cielo, cena |
| c elsewhere | k | casa, cosa |
| ch | k | chiave |
| g + e/i | j | giorno, gente |
| g elsewhere | g | gatto |
| gh | g | spaghetti |
| gli | lli (as in "million") | famiglia |
| gn | ny | gnocchi |
| sc + e/i | sh | pesce |
| qu | kw | quando |
| h | silent | ho, hanno |
| z | ts / dz | pizza, zero |
| double consonants | held longer | palla, mamma |

**Stress:** usually the second-to-last syllable; final accents mark stress (*città, perché*).`,
  },
  {
    language: "it",
    category: "grammar",
    title: "Italian: grammar essentials",
    tags: ["grammar", "basics"],
    content: `## Word order & questions
- Subject – verb – object: *Maria legge un libro.*
- Questions by intonation: *Parli italiano?*
- Negation: *non* before the verb — *Non parlo francese.*

## Nouns & articles

| | Masculine | Feminine |
| --- | --- | --- |
| singular | il libro / un libro | la casa / una casa |
| plural | i libri | le case |

## Present tense

| | parlare | credere | dormire |
| --- | --- | --- | --- |
| io | parlo | credo | dormo |
| tu | parli | credi | dormi |
| lui/lei | parla | crede | dorme |
| noi | parliamo | crediamo | dormiamo |

## Essere vs avere
- **essere** — identity/state: *Sono studente.*
- **avere** — possession/age: *Ho venti anni.*

## Useful phrases
- Per favore / Grazie / Prego
- Dov'è…? — where is…?
- Vorrei… — I would like…`,
  },
];
