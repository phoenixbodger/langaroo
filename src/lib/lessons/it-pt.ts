import type { GrammarLesson } from "@/types";

export const IT_PT_LESSONS: GrammarLesson[] = [
  {
    id: "it-foundations",
    language: "it",
    title: "Italian: Foundations",
    level: "beginner",
    summary: "Articles, essere/avere and present tense verb endings.",
    content: `## Articles
**il libro** (m.), **la casa** (f.), **l'** before a vowel, plural **i libri / le case**.

## Essere & avere
- **essere** — *sono, sei, è, siamo, siete, sono*
- **avere** — *ho, hai, ha, abbiamo, avete, hanno*

## Present tense
- *parlare*: parlo, parli, parla, parliamo, parlate, parlano
- *credere*: credo, credi, crede, crediamo, credete, credono
- *dormire*: dormo, dormi, dorme, dormiamo, dormite, dormono

## Questions & negation
Questions use intonation: *Parli italiano?* Negation: **non** before the verb: *Non parlo francese.*`,
    exercises: [
      {
        id: "it-f-1",
        type: "multiple-choice",
        prompt: "Io ___ italiano.",
        options: ["parlo", "parli", "parla"],
        answer: "parlo",
        explanation: "Io takes the -o ending: parlo.",
      },
      {
        id: "it-f-2",
        type: "fill-blank",
        prompt: "Complete with the article: ___ casa è grande.",
        answer: "La",
        explanation: "casa is feminine singular → la.",
      },
      {
        id: "it-f-3",
        type: "translate",
        prompt: "Translate into Italian: I am a student.",
        answer: "Sono studente | Sono uno studente | Io sono studente",
        explanation: "essere with io → sono; professions usually omit the article.",
      },
    ],
  },
  {
    id: "pt-foundations",
    language: "pt",
    title: "Portuguese: Foundations",
    level: "beginner",
    summary: "Articles, ser/estar and present tense verb endings.",
    content: `## Articles
**o livro** (m.), **a casa** (f.), plural **os livros / as casas**.

## Ser & estar
- **ser** — identity/origin: *Sou estudante.*
- **estar** — location/temporary state: *Estou cansado.*

## Present tense
- *falar*: falo, fala, fala, falamos, falam
- *comer*: como, come, come, comemos, comem
- *abrir*: abro, abre, abre, abrimos, abrem

## Questions & negation
Questions by intonation: *Você fala português?* Negation: **não** before the verb: *Não falo inglês.*`,
    exercises: [
      {
        id: "pt-f-1",
        type: "multiple-choice",
        prompt: "Eu ___ português.",
        options: ["falo", "fala", "falamos"],
        answer: "falo",
        explanation: "Eu takes the -o ending: falo.",
      },
      {
        id: "pt-f-2",
        type: "fill-blank",
        prompt: "Complete with the article: ___ livro é novo.",
        answer: "O",
        explanation: "livro is masculine singular → o.",
      },
      {
        id: "pt-f-3",
        type: "translate",
        prompt: "Translate into Portuguese: I would like water.",
        answer: "Eu gostaria de água | Gostaria de água | Eu quero água",
        explanation: "Gostaria de + noun is a polite way to ask.",
      },
    ],
  },
];
