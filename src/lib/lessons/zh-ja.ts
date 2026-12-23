import type { GrammarLesson } from "@/types";

export const ZH_JA_LESSONS: GrammarLesson[] = [
  {
    id: "zh-foundations",
    language: "zh",
    title: "Chinese: Foundations",
    level: "beginner",
    summary: "Word order, 是, question particle 吗, and measure words.",
    content: `## Word order
Subject – verb – object: **我学中文** (I study Chinese). Time expressions come before the verb: **我明天去北京**.

## Key particles

| Word | Function | Example |
| --- | --- | --- |
| 的 | possessive | 我的书 (my book) |
| 是 | to be | 我是学生 |
| 不 | negation | 我不喝咖啡 |
| 吗 | yes/no question | 你好吗？ |
| 了 | completed action | 我吃了饭 |

## Measure words
A number needs a measure word: **一个人** (one person), **一本书** (one book).

## No conjugation
Verbs never change form — context and particles show time.`,
    exercises: [
      {
        id: "zh-f-1",
        type: "multiple-choice",
        prompt: "我 ___ 学生。(I am a student.)",
        options: ["是", "不", "的"],
        answer: "是",
        explanation: "是 (shì) links the subject to the noun.",
      },
      {
        id: "zh-f-2",
        type: "fill-blank",
        prompt: "Add the question particle: 你好___？(How are you?)",
        answer: "吗",
        explanation: "吗 (ma) turns a statement into a yes/no question.",
      },
      {
        id: "zh-f-3",
        type: "translate",
        prompt: "Translate into Chinese: I study Chinese.",
        answer: "我学中文 | 我学习中文",
        explanation: "Subject + verb + object: 我 (I) + 学 (study) + 中文 (Chinese).",
      },
    ],
  },
  {
    id: "ja-foundations",
    language: "ja",
    title: "Japanese: Foundations",
    level: "beginner",
    summary: "SOV order, core particles, です/ます politeness and asking questions.",
    content: `## Word order
Subject – object – **verb**: **私は本を読みます。** (I read books.)

## Key particles

| Particle | Function | Example |
| --- | --- | --- |
| は | topic | 私は学生です |
| が | subject | 猫がいます |
| を | direct object | 本を読む |
| に | direction / time | 学校に行く |
| で | place / means | 電車で行く |
| の | possession | 私の本 |

## Politeness
**です / ます** are polite: *行きます* (I go). Questions add **か**: *学生ですか。* Negation: **ません**: *食べません*.

## Useful phrases
こんにちは (hello), ありがとうございます (thank you), すみません (excuse me).`,
    exercises: [
      {
        id: "ja-f-1",
        type: "multiple-choice",
        prompt: "私は学生___。",
        options: ["です", "か", "を"],
        answer: "です",
        explanation: "です is the polite copula: 'I am a student'.",
      },
      {
        id: "ja-f-2",
        type: "fill-blank",
        prompt: "Add the direct object particle: 本___読む (read a book)",
        answer: "を",
        explanation: "を marks the direct object of the verb.",
      },
      {
        id: "ja-f-3",
        type: "translate",
        prompt: "Translate into Japanese: I go to school.",
        answer: "学校に行きます | 学校へ行きます",
        explanation: "学校 (school) + に (direction) + 行きます (go).",
      },
    ],
  },
];
