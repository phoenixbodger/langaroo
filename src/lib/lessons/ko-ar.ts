import type { GrammarLesson } from "@/types";

export const KO_AR_LESSONS: GrammarLesson[] = [
  {
    id: "ko-foundations",
    language: "ko",
    title: "Korean: Foundations",
    level: "beginner",
    summary: "SOV order, particles, polite endings and questions.",
    content: `## Word order
Subject – object – **verb**: **저는 책을 읽어요.** (I read books.)

## Key particles

| Particle | Function | Example |
| --- | --- | --- |
| 은/는 | topic | 저는 학생이에요 |
| 이/가 | subject | 고양이가 있어요 |
| 을/를 | object | 책을 읽어요 |
| 에 | to / at | 학교에 가요 |
| 에서 | at (action) | 집에서 먹어요 |

Each particle has two forms: after a consonant (은, 이, 을) vs after a vowel (는, 가, 를).

## Politeness
- **-아요 / -어요** polite informal: *가요* (I go)
- **-습니다** formal polite: *갑니다*
- **이에요 / 입니다** — to be: *학생이에요*

## Questions & negation
Questions rise in intonation: *학생이에요?* Negation: **안** before the verb: *안 가요.*`,
    exercises: [
      {
        id: "ko-f-1",
        type: "multiple-choice",
        prompt: "저는 학생___.",
        options: ["이에요", "을", "에"],
        answer: "이에요",
        explanation: "이에요 is the polite copula after a consonant.",
      },
      {
        id: "ko-f-2",
        type: "fill-blank",
        prompt: "Add the object particle: 책___ 읽어요 (read a book)",
        answer: "을",
        explanation: "책 ends in a consonant, so the object particle is 을.",
      },
      {
        id: "ko-f-3",
        type: "translate",
        prompt: "Translate into Korean: I go to school.",
        answer: "학교에 가요 | 저는 학교에 가요",
        explanation: "학교 (school) + 에 (to) + 가요 (go).",
      },
    ],
  },
  {
    id: "ar-foundations",
    language: "ar",
    title: "Arabic: Foundations",
    level: "beginner",
    summary: "Nominal sentences, the definite article, gender and pronouns.",
    content: `## Sentences without "is"
Nominal sentence: subject then predicate — **البيت كبير** (the house is big).
Verbal sentence: verb – subject – object — **يقرأ أحمد الكتاب**.

## Definite article
**ال** (*al-*): **كتاب** (a book) → **الكتاب** (the book). It does not change with gender or number.

## Gender
Nouns are masculine or feminine; feminine usually ends in **ة**: **معلمة** (female teacher).

## Pronouns
أنا (I), أنتَ/أنتِ (you m./f.), هو (he), هي (she), نحن (we).

## Possession
Suffixes: **كتابي** (my book); or idafa: **كتاب أحمد** (Ahmed's book).`,
    exercises: [
      {
        id: "ar-f-1",
        type: "multiple-choice",
        prompt: "أنا ___ (I am a male student.)",
        options: ["طالب", "طالبة", "طلاب"],
        answer: "طالب",
        explanation: "طالب is the masculine singular form.",
      },
      {
        id: "ar-f-2",
        type: "fill-blank",
        prompt: "Add the definite article to make 'the book': ___كتاب",
        answer: "ال",
        explanation: "ال (al-) makes the noun definite.",
      },
      {
        id: "ar-f-3",
        type: "translate",
        prompt: "Translate into Arabic: Thank you.",
        answer: "شكراً | شكرا",
        explanation: "شكراً (shukran) means thank you.",
      },
    ],
  },
];
