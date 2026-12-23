import type { BuiltInSeed } from "./seed";

export const RUSSIAN_REFS: BuiltInSeed[] = [
  {
    language: "ru",
    category: "pronunciation",
    title: "Russian: Cyrillic & sounds",
    tags: ["pronunciation", "alphabet"],
    content: `## Cyrillic alphabet

| Letter | Sound | Letter | Sound |
| --- | --- | --- | --- |
| А а | a | Р р | r |
| Б б | b | С с | s |
| В в | v | Т т | t |
| Г г | g | У у | u |
| Д д | d | Ф ф | f |
| Е е | ye/e | Х х | kh |
| Ё ё | yo | Ц ц | ts |
| Ж ж | zh | Ч ч | ch |
| З з | z | Ш ш | sh |
| И и | i | Щ щ | shch |
| Й й | y | Ъ ъ | hard sign (no sound) |
| К к | k | Ы ы | y (hard i) |
| Л л | l | Ь ь | soft sign (palatalises) |
| М м | m | Э э | e |
| Н н | n | Ю ю | yu |
| О о | o | Я я | ya |
| П п | p | | |

## Stress & vowels
Unstressed **о** sounds like *a*: **молоко** — malako. Stress is not written and can change meaning; listen carefully.`,
  },
  {
    language: "ru",
    category: "grammar",
    title: "Russian: grammar essentials",
    tags: ["grammar", "basics"],
    content: `## Word order
Flexible; neutral order is subject – verb – object: *Мария читает книгу.*
Questions by intonation or question words: *Ты говоришь по-русски?*

## No articles
Russian has no words for "a" or "the": *книга* = a book / the book.

## Case system (6 cases)
Nouns change endings by role. Example *книга* (book):

| Case | Form | Usage |
| --- | --- | --- |
| Nominative | книга | subject |
| Genitive | книги | of / absence |
| Dative | книге | to |
| Accusative | книгу | direct object |
| Instrumental | книгой | with / by |
| Prepositional | о книге | about / in |

## Pronouns: я, ты, он/она, мы, вы, они
- To be: **быть** has no present form — *Я студент.* (I am a student.)
- To have: **у меня есть…** — *У меня есть книга.*

## Useful phrases
- Здравствуйте / Спасибо
- Где…? — where is…?
- Пожалуйста — please / you're welcome`,
  },
];
