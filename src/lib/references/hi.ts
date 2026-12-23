import type { BuiltInSeed } from "./seed";

export const HINDI_REFS: BuiltInSeed[] = [
  {
    language: "hi",
    category: "pronunciation",
    title: "Hindi: Devanagari & sounds",
    tags: ["pronunciation", "devanagari"],
    content: `## Devanagari script
Devanagari is written **left to right**. Consonants carry an inherent **a**; other vowels are attached with signs (*mātrā*). A *halant* (्) suppresses the vowel.

## Vowels

| Devanagari | Sound | Devanagari | Sound |
| --- | --- | --- | --- |
| अ | a | ओ | o |
| आ | ā | औ | au |
| इ | i | ए | e |
| ई | ī | ऐ | ai |
| उ | u | ऋ | ṛ |
| ऊ | ū | अं | aṃ |

## Consonant groups (examples)

| | Unvoiced | Voiced | Nasal |
| --- | --- | --- | --- |
| Velar | क k, ख kh | ग g, घ gh | ङ ṅ |
| Palatal | च c, छ ch | ज j, झ jh | ञ ñ |
| Retroflex | ट ṭ, ठ ṭh | ड ḍ, ढ ḍh | ण ṇ |
| Dental | त t, थ th | द d, ध dh | न n |
| Labial | प p, फ ph | ब b, भ bh | म m |

**Aspirated** consonants (kha, gha, tha…) are pronounced with a puff of air.

## Reading example
**भारत** — bhārat (India): भ + ा + र + त`,
  },
  {
    language: "hi",
    category: "grammar",
    title: "Hindi: grammar essentials",
    tags: ["grammar", "basics"],
    content: `## Word order
Subject – object – **verb** at the end: *मैं हिंदी बोलता हूँ।* (I speak Hindi.)
Verbs agree with gender and number: *बोलता हूँ* (m.) / *बोलती हूँ* (f.).

## Key postpositions
Hindi uses **post**positions after nouns:

| | Meaning | Example |
| --- | --- | --- |
| का/की/के | of | राम का घर |
| में | in | घर में |
| पर | on | मेज़ पर |
| को | to / object | मैं इस्लामाबाद को जाता हूँ |
| से | from | दिल्ली से |

## Linking verb
- **है / हैं** — is / are: *यह किताब है।* (This is a book.)

## Questions & negation
- Yes/no questions: add **क्या** at the start — *क्या आप हिंदी बोलते हैं?*
- Negation: **नहीं** before the verb — *मैं नहीं जाता।*

## Useful phrases
- नमस्ते / धन्यवाद
- …कहाँ है? — where is…?
- कृपया मदद करें — please help me`,
  },
];
