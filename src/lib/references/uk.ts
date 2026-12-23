import type { BuiltInSeed } from "./seed";

export const UKRAINIAN_REFS: BuiltInSeed[] = [
  {
    language: "uk",
    category: "pronunciation",
    title: "Ukrainian: Cyrillic & sounds",
    tags: ["pronunciation", "alphabet"],
    content: `## Cyrillic alphabet (Ukrainian)

| Letter | Sound | Letter | Sound |
| --- | --- | --- | --- |
| А а | a | П п | p |
| Б б | b | Р р | r |
| В в | v | С с | s |
| Г г | h (voiced) | Т т | t |
| Ґ ґ | g | У у | u |
| Д д | d | Ф ф | f |
| Е е | e | Х х | kh |
| Є є | ye / ie | Ц ц | ts |
| Ж ж | zh | Ч ч | ch |
| З з | z | Ш ш | sh |
| И и | y (hard i) | Щ щ | shch |
| І і | i | Ь ь | soft sign |
| Ї ї | yi | Ю ю | yu |
| Й й | y | Я я | ya |
| К к | k | | |
| Л л | l | М м | m |
| Н н | n | О о | o |

## Differences from Russian
- **Г** is *h* (voiced), not *g*; **Ґ** is the hard *g*.
- **Є** (ye), **Ї** (yi), **І** (i) replace Russian е, ы, и patterns.
- **И** is a hard *y* sound, not i.

Example: **Україна** — Ukrayina.`,
  },
  {
    language: "uk",
    category: "grammar",
    title: "Ukrainian: grammar essentials",
    tags: ["grammar", "basics"],
    content: `## Word order
Flexible; neutral order is subject – verb – object: *Марія читає книгу.*
Questions by intonation or question words: *Ти говориш українською?*

## No articles
There are no words for "a" or "the": *книга* = a book / the book.

## Cases (7)
Nouns change endings by role. Example *книга* (book):

| Case | Form | Usage |
| --- | --- | --- |
| Nominative | книга | subject |
| Genitive | книги | of / absence |
| Dative | книзі | to |
| Accusative | книгу | direct object |
| Instrumental | книгою | with / by |
| Locative | на книзі | on / in |
| Vocative | книго | addressing |

## Key structures
- Present "to be" is omitted: *Я студент.* (I am a student.)
- "To have": **у мене є…** — *У мене є книга.*
- Negation: **не** before the verb — *Я не знаю.*

## Useful phrases
- Вітаю / Дякую
- Де…? — where is…?
- Будь ласка — please / you're welcome`,
  },
];
