import { normalizeAnswer } from "@/lib/ai/prompts";

export type TextConverter = (text: string) => string;

const identity: TextConverter = (text) => text;

/**
 * Compare a learner's answer with the expected answer. Pipe-separated
 * alternatives are allowed (e.g. "我学中文 | 我学习中文").
 *
 * Both sides are passed through `convert` first, so a Simplified / Traditional
 * display preference accepts the answer in either script.
 */
export function isAnswerCorrect(
  given: string,
  expected: string,
  convert: TextConverter = identity
): boolean {
  const normalized = normalizeAnswer(convert(given));
  if (!normalized) return false;
  return expected
    .split("|")
    .map((alternative) => normalizeAnswer(convert(alternative)))
    .filter(Boolean)
    .some((alternative) => alternative === normalized);
}
