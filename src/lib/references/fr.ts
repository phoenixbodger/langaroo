import type { BuiltInSeed } from "./seed";

export const FRENCH_REFS: BuiltInSeed[] = [
  {
    language: "fr",
    category: "pronunciation",
    title: "French: pronunciation guide",
    tags: ["pronunciation", "alphabet"],
    content: `## Key sounds

| Spelling | Sound | Example |
| --- | --- | --- |
| a, i, o, y | plain vowels | la, si, mot |
| é | ay | clé, été |
| è, ê, ai | short e | père, lait |
| e at word end | silent | porte, table |
| ou | oo | bonjour |
| oi | wah | moi, voiture |
| u | tight rounded u (say "ee" with rounded lips) | tu, lune |
| eu, œu | like "uh" with rounded lips | deux, sœur |
| ch | sh | chat |
| gn | ny | gagner |
| qu | k | que |
| h | silent | heure, hôtel |
| final s, t, d, x, p, z | usually silent | les, petit, vous |

**Nasal vowels:** *an/en* (ɑ̃), *on* (ɔ̃), *in/un* (ɛ̃) — e.g. *France, bonjour, merci*.`,
  },
  {
    language: "fr",
    category: "grammar",
    title: "French: grammar essentials",
    tags: ["grammar", "basics"],
    content: `## Word order & questions
- Subject – verb – object: *Marie lit un livre.*
- Questions: intonation (*Tu parles français ?*) or inversion (*Parles-tu français ?*)
- Negation: *ne … pas* around the verb — *Je ne parle pas.*

## Nouns & articles

| | Masculine | Feminine |
| --- | --- | --- |
| definite | le livre | la maison |
| plural | les livres | les maisons |
| indefinite | un livre | une maison |

## Present tense

| | parler | finir | être |
| --- | --- | --- | --- |
| je | parle | finis | suis |
| tu | parles | finis | es |
| il/elle | parle | finit | est |
| nous | parlons | finissons | sommes |

## Useful phrases
- Bonjour / Merci / S'il vous plaît
- Où est… ? — where is…?
- Je voudrais… — I would like…`,
  },
];
