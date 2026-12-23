import type { BuiltInSeed } from "./seed";

export const JAPANESE_REFS: BuiltInSeed[] = [
  {
    language: "ja",
    category: "pronunciation",
    title: "Japanese: sounds & kana",
    tags: ["pronunciation", "kana"],
    content: `## The two kana systems
- **Hiragana** — grammatical words and native words: あ い う え お
- **Katakana** — loanwords and emphasis: ア イ ウ エ オ
- **Kanji** — Chinese characters carrying meaning: 日, 本, 語

## Basic morae

| | a | i | u | e | o |
| --- | --- | --- | --- | --- | --- |
| – | あ a | い i | う u | え e | お o |
| k | か ka | き ki | く ku | け ke | こ ko |
| s | さ sa | し shi | す su | せ se | そ so |
| t | た ta | ち chi | つ tsu | て te | と to |
| n | な na | に ni | ぬ nu | ね ne | の no |
| h | は ha | ひ hi | ふ fu | へ he | ほ ho |
| m | ま ma | み mi | む mu | め me | も mo |

## Special points
- **Long vowels** are held twice as long: おばさん (aunt) vs おばあさん (grandmother)
- **っ** doubles the next consonant: きって (stamp)
- **ん** is a moraic nasal: にほん (Japan)
- Pitch accent distinguishes words; japanese is **mora-timed**.`,
  },
  {
    language: "ja",
    category: "grammar",
    title: "Japanese: grammar essentials",
    tags: ["grammar", "basics"],
    content: `## Word order
Subject – object – **verb** at the end: *私は本を読みます。* (I read books.)

## Particles (very important)

| Particle | Function | Example |
| --- | --- | --- |
| は | topic | 私は学生です |
| が | subject | 猫がいます |
| を | direct object | 本を読む |
| に | direction / time | 学校に行く |
| で | place of action / means | 電車で行く |
| の | possession | 私の本 |
| も | also | 私も行く |

## Politeness
- **です / ます** — polite forms: *行きます* (I go)
- Plain forms are used in casual speech: *行く*

## Key patterns
- Question: add **か** at the end — *学生ですか。*
- Negation: **ません** (polite) / **ない** (plain) — *食べません*
- Adjectives: *おいしい* (delicious) — *おいしいです*

## Useful phrases
- こんにちは / ありがとうございます
- すみません — excuse me / sorry
- …はどこですか — where is …?`,
  },
];
