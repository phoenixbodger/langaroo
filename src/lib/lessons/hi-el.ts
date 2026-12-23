import type { GrammarLesson } from "@/types";

export const HI_EL_LESSONS: GrammarLesson[] = [
  {
    id: "hi-foundations",
    language: "hi",
    title: "Hindi: Foundations",
    level: "beginner",
    summary: "SOV order, postpositions, linking verb है and questions.",
    content: `## Word order
Subject – object – **verb**: **मैं हिंदी बोलता हूँ।** (I speak Hindi.)
Verbs agree with gender and number: *बोलता हूँ* (m.) / *बोलती हूँ* (f.).

## Postpositions (after the noun)

| | Meaning | Example |
| --- | --- | --- |
| का/की/के | of | राम का घर |
| में | in | घर में |
| पर | on | मेज़ पर |
| से | from | दिल्ली से |

## Linking verb
**है / हैं** — is / are: **यह किताब है।** (This is a book.)

## Questions & negation
Add **क्या** to ask yes/no: *क्या आप हिंदी बोलते हैं?*
Negate with **नहीं** before the verb: *मैं नहीं जाता।*`,
    exercises: [
      {
        id: "hi-f-1",
        type: "multiple-choice",
        prompt: "मैं हिंदी ___। (I speak Hindi.)",
        options: ["बोलता हूँ", "बोलता है", "बोलती हो"],
        answer: "बोलता हूँ",
        explanation: "With मैं (masculine speaker) use बोलता हूँ.",
      },
      {
        id: "hi-f-2",
        type: "fill-blank",
        prompt: "Add the linking verb: यह किताब ___। (This is a book.)",
        answer: "है",
        explanation: "है is 'is' for singular subjects.",
      },
      {
        id: "hi-f-3",
        type: "translate",
        prompt: "Translate into Hindi: Thank you.",
        answer: "धन्यवाद | शुक्रिया",
        explanation: "धन्यवाद (dhanyavād) is a formal thank you.",
      },
    ],
  },
  {
    id: "el-foundations",
    language: "el",
    title: "Greek: Foundations",
    level: "beginner",
    summary: "Articles and gender, είμαι/έχω, present tense and the question mark.",
    content: `## Articles & gender

| | Masculine | Feminine | Neuter |
| --- | --- | --- | --- |
| the (sg) | ο | η | το |
| the (pl) | οι | οι | τα |

Nouns typically end in -ος/-ης (m.), -η/-α (f.), -ο (n.).

## Present tense: γράφω
*εγώ γράφω, εσύ γράφεις, αυτός γράφει, εμείς γράφουμε, εσείς γράφετε, αυτοί γράφουν*

## Key verbs
- **είμαι** — to be: *Είμαι φοιτητής.*
- **έχω** — to have: *Έχω ένα βιβλίο.*

## Questions & negation
Greek uses **;** at the end of questions: *Μιλάς ελληνικά;*
Negation: **δεν** before the verb: *Δεν μιλάω.*`,
    exercises: [
      {
        id: "el-f-1",
        type: "multiple-choice",
        prompt: "Εγώ ___ φοιτητής. (I am a student.)",
        options: ["είμαι", "είσαι", "είναι"],
        answer: "είμαι",
        explanation: "είμαι is the first person singular of 'to be'.",
      },
      {
        id: "el-f-2",
        type: "fill-blank",
        prompt: "Add the feminine singular article: ___ γλώσσα (the language)",
        answer: "η",
        explanation: "γλώσσα is feminine, so 'the' is η.",
      },
      {
        id: "el-f-3",
        type: "translate",
        prompt: "Translate into Greek: Thank you.",
        answer: "Ευχαριστώ",
        explanation: "Ευχαριστώ (efcharistó) means thank you.",
      },
    ],
  },
];
