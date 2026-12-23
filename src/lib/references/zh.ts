import type { BuiltInSeed } from "./seed";

export const CHINESE_REFS: BuiltInSeed[] = [
  {
    language: "zh",
    category: "pronunciation",
    title: "Chinese: pinyin & tones",
    tags: ["pronunciation", "pinyin", "tones"],
    content: `## Pinyin basics

| Initials | Sounds like |
| --- | --- |
| b p m f | b, p, m, f |
| d t n l | d, t, n, l |
| g k h | g, k, h |
| j q x | j, ch, sh (before i/ü) |
| zh ch sh r | j, ch, sh, r (retroflex) |
| z c s | ds, ts, s |

| Finals | Sounds like |
| --- | --- |
| a o e i u ü | ah, aw, uh, ee, oo, ü |
| ai ei ao ou | eye, ay, ow, oh |
| an en ang eng ong | an, en, ahng, ung, ong |
| ia ie iao iu | yah, yeh, yow, yo |
| ua uo uai ui | wah, woh, why, way |

## The four tones
1. **mā** — high and flat
2. **má** — rising
3. **mǎ** — falling then rising
4. **mà** — falling

Neutral tone: short and light — *ma* (question particle).

Example: **māma mǎ mǎ** — *妈妈骑马* (mother rides a horse).`,
  },
  {
    language: "zh",
    category: "grammar",
    title: "Chinese: grammar essentials",
    tags: ["grammar", "basics"],
    content: `## Word order
- Subject – verb – object: *我学中文。* (I study Chinese.)
- Topic – comment: *这本书很好看。* (This book is very good.)
- Time comes before the verb: *我明天去北京。*

## No conjugation
Verbs never change form. Aspect is marked by particles:
- **了** — completed action: *我吃了饭。*
- **在** — ongoing: *他在看书。*
- **过** — experience: *我去过中国。*

## Key particles & words
| Word | Function | Example |
| --- | --- | --- |
| 的 | possessive / modifier | 我的书 (my book) |
| 是 | to be | 我是学生 (I am a student) |
| 不 | negation (present) | 我不喝咖啡 |
| 没 | negation (past/have) | 我没有钱 |
| 吗 | yes/no question | 你好吗？ |
| 很 | very | 很好 |

## Measure words
Numbers need a measure word: *一个人*, *一本书*, *三只猫*.`,
  },
];
