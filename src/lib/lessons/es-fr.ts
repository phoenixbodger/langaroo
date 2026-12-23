import type { GrammarLesson } from "@/types";

export const ES_FR_LESSONS: GrammarLesson[] = [
  {
    id: "es-foundations",
    language: "es",
    title: "Spanish: Foundations",
    level: "beginner",
    summary: "Articles and gender, ser vs estar, present tense and basic questions.",
    content: `## Gender & articles
Nouns are masculine or feminine: **el libro** (m.) / **la casa** (f.); plurals **los libros** / **las casas**.

## Ser vs estar
- **ser** — identity, origin, profession: *Soy estudiante.*
- **estar** — location, temporary state: *Estoy cansado.*

## Present tense
- *hablar*: hablo, hablas, habla, hablamos, habláis, hablan
- *comer*: como, comes, come, comemos, coméis, comen
- *vivir*: vivo, vives, vive, vivimos, vivís, viven

## Questions & negation
Add **¿ … ?**; negate with **no** before the verb: *No hablo francés.*`,
    exercises: [
      {
        id: "es-f-1",
        type: "multiple-choice",
        prompt: "¿Cómo ___ tú?",
        options: ["estás", "está", "estoy"],
        answer: "estás",
        explanation: "Tú takes the -as ending: estás.",
      },
      {
        id: "es-f-2",
        type: "fill-blank",
        prompt: "Complete with the definite article: ___ casa es grande.",
        answer: "La",
        explanation: "casa is feminine singular, so use la.",
      },
      {
        id: "es-f-3",
        type: "translate",
        prompt: "Translate into Spanish: I speak Spanish.",
        answer: "Hablo español | Hablo español. | Yo hablo español",
        explanation: "hablar → yo hablo; the subject pronoun is optional.",
      },
    ],
  },
  {
    id: "fr-foundations",
    language: "fr",
    title: "French: Foundations",
    level: "beginner",
    summary: "Articles and gender, être/avoir, present tense and questions.",
    content: `## Gender & articles
Singular: **le livre** (m.) / **la maison** (f.); before a vowel **l'** (l'école); plural **les**.

## Être & avoir
- **être** — to be: *Je suis, tu es, il est, nous sommes, vous êtes, ils sont*
- **avoir** — to have: *J'ai, tu as, il a, nous avons, vous avez, ils ont*

## -er verbs (parler)
*je parle, tu parles, il parle, nous parlons, vous parlez, ils parlent*

## Questions & negation
- Questions: *Tu parles français ?* (rising intonation) or inversion *Parles-tu français ?*
- Negation: **ne … pas** around the verb: *Je ne parle pas.*`,
    exercises: [
      {
        id: "fr-f-1",
        type: "multiple-choice",
        prompt: "Je ___ étudiant.",
        options: ["suis", "es", "est"],
        answer: "suis",
        explanation: "être with je → suis.",
      },
      {
        id: "fr-f-2",
        type: "fill-blank",
        prompt: "Complete with the article: ___ livre est intéressant.",
        answer: "Le",
        explanation: "livre is masculine singular → le.",
      },
      {
        id: "fr-f-3",
        type: "translate",
        prompt: "Translate into French: I would like a coffee.",
        answer: "Je voudrais un café | Je voudrais un café.",
        explanation: "Je voudrais is the polite way to say 'I would like'.",
      },
    ],
  },
];
