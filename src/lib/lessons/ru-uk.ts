import type { GrammarLesson } from "@/types";

export const RU_UK_LESSONS: GrammarLesson[] = [
  {
    id: "ru-foundations",
    language: "ru",
    title: "Russian: Foundations",
    level: "beginner",
    summary: "No articles, the six-case system and core sentence patterns.",
    content: `## No articles, no present "be"
**книга** = a book / the book. Present tense of *быть* is omitted: **Я студент.** (I am a student.)

## The six cases (example: книга — book)

| Case | Form | Usage |
| --- | --- | --- |
| Nominative | книга | subject |
| Genitive | книги | of / absence |
| Dative | книге | to |
| Accusative | книгу | direct object |
| Instrumental | книгой | with / by |
| Prepositional | о книге | about |

## "To have"
**У меня есть…** — *У меня есть книга.* (I have a book.)

## Negation & questions
**не** before the verb: *Я не знаю.* Questions by intonation: *Ты говоришь по-русски?*`,
    exercises: [
      {
        id: "ru-f-1",
        type: "multiple-choice",
        prompt: "Я читаю ___ . (I read a book — accusative)",
        options: ["книгу", "книга", "книге"],
        answer: "книгу",
        explanation: "The direct object takes the accusative case: книга → книгу.",
      },
      {
        id: "ru-f-2",
        type: "fill-blank",
        prompt: "Put 'книга' in the prepositional case: о ___ (about a book)",
        answer: "книге",
        explanation: "After о, the prepositional ending is -е: книге.",
      },
      {
        id: "ru-f-3",
        type: "translate",
        prompt: "Translate into Russian: Thank you.",
        answer: "Спасибо | спасибо",
        explanation: "Спасибо (spasibo) means thank you.",
      },
    ],
  },
  {
    id: "uk-foundations",
    language: "uk",
    title: "Ukrainian: Foundations",
    level: "beginner",
    summary: "No articles, seven cases, у мене є and core sentence patterns.",
    content: `## No articles, no present "be"
**книга** = a book / the book. Present tense of 'to be' is omitted: **Я студент.** (I am a student.)

## Cases (example: книга — book)

| Case | Form | Usage |
| --- | --- | --- |
| Nominative | книга | subject |
| Genitive | книги | of / absence |
| Dative | книзі | to |
| Accusative | книгу | direct object |
| Instrumental | книгою | with / by |
| Locative | на книзі | on / in |
| Vocative | книго | addressing |

## "To have"
**У мене є…** — *У мене є книга.* (I have a book.)

## Negation & questions
**не** before the verb: *Я не знаю.* Questions by intonation: *Ти говориш українською?*`,
    exercises: [
      {
        id: "uk-f-1",
        type: "multiple-choice",
        prompt: "Я читаю ___ . (I read a book — accusative)",
        options: ["книгу", "книга", "книзі"],
        answer: "книгу",
        explanation: "The direct object takes the accusative: книга → книгу.",
      },
      {
        id: "uk-f-2",
        type: "fill-blank",
        prompt: "Put 'книга' in the locative: на ___ (on a book)",
        answer: "книзі",
        explanation: "The locative ending is -і: на книзі.",
      },
      {
        id: "uk-f-3",
        type: "translate",
        prompt: "Translate into Ukrainian: Thank you.",
        answer: "Дякую | дякую",
        explanation: "Дякую (dyakuyu) means thank you.",
      },
    ],
  },
];
