import type { BuiltInSeed } from "./seed";

export const KOREAN_REFS: BuiltInSeed[] = [
  {
    language: "ko",
    category: "pronunciation",
    title: "Korean: hangul & pronunciation",
    tags: ["pronunciation", "hangul"],
    content: `## Hangul blocks
Korean syllables are written in blocks: **한 = ㅎ + ㅏ + ㄴ**.
Each block has a consonant, a vowel and an optional final consonant (*batchim*).

## Basic consonants

| Letter | Sound | Letter | Sound |
| --- | --- | --- | --- |
| ㄱ | g/k | ㅅ | s |
| ㄴ | n | ㅇ | silent at start, ng at end |
| ㄷ | d/t | ㅈ | j |
| ㄹ | r/l | ㅊ | ch |
| ㅁ | m | ㅋ | k |
| ㅂ | b/p | ㅌ | t |
| ㅎ | h | ㅍ | p |

## Vowels
- ㅏ a, ㅓ eo, ㅗ o, ㅜ u, ㅡ eu, ㅣ i
- ㅑ ya, ㅕ yeo, ㅛ yo, ㅠ yu
- ㅐ ae, ㅔ e

## Batchim (final consonants)
The final consonant changes sound at the end of a block:
- ㄱ, ㄷ, ㅂ → k, t, p (released softly)
- ㅇ → ng — *강 gang*

Example: **한국어** — han-guk-eo (Korean language).`,
  },
  {
    language: "ko",
    category: "grammar",
    title: "Korean: grammar essentials",
    tags: ["grammar", "basics"],
    content: `## Word order
Subject – object – **verb** at the end: *저는 책을 읽어요.* (I read books.)

## Particles

| Particle | Function | Example |
| --- | --- | --- |
| 은 / 는 | topic | 저는 학생이에요 |
| 이 / 가 | subject | 고양이가 있어요 |
| 을 / 를 | object | 책을 읽어요 |
| 에 | to / at (direction) | 학교에 가요 |
| 에서 | at (place of action) | 집에서 먹어요 |
| 의 | possession | 저의 책 |

Particles have two forms: after a consonant vs after a vowel (은/는, 이/가, 을/를).

## Politeness
- **-아요 / -어요** — polite informal: *가요* (I go)
- **-습니다 / -ㅂ니다** — formal polite: *갑니다*
- **입니다 / 이에요** — to be

## Questions & negation
- Questions rise in intonation: *학생이에요?*
- Negation: **안** before the verb — *안 가요.*
- **못** — cannot: *못 먹어요.*

## Useful phrases
- 안녕하세요 / 감사합니다
- …이/가 어디에 있어요? — where is …?`,
  },
];
