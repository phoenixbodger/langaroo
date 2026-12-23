import type { SrsData, SrsGrade } from "@/types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Initial SM-2 state: a new word is due immediately */
export function initialSrsData(): SrsData {
  return {
    due: Date.now(),
    interval: 0,
    easeFactor: 2.5,
    repetitions: 0,
    lapses: 0,
  };
}

/**
 * SM-2 spaced repetition scheduling.
 * "again" resets the streak; hard/good/easy graduate the interval.
 */
export function scheduleNextReview(srs: SrsData, grade: SrsGrade): SrsData {
  let { interval, easeFactor, repetitions, lapses } = srs;

  if (grade === "again") {
    lapses += 1;
    repetitions = 0;
    interval = 0;
    easeFactor = Math.max(1.3, easeFactor - 0.2);
    return {
      due: Date.now() + 10 * 60 * 1000, // retry in 10 minutes
      interval,
      easeFactor,
      repetitions,
      lapses,
    };
  }

  if (grade === "hard") {
    easeFactor = Math.max(1.3, easeFactor - 0.15);
    interval = repetitions === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
  } else if (grade === "good") {
    if (repetitions === 0) interval = 1;
    else if (repetitions === 1) interval = 6;
    else interval = Math.round(interval * easeFactor);
  } else {
    // easy
    easeFactor = Math.min(3.0, easeFactor + 0.15);
    interval =
      repetitions === 0 ? 3 : Math.round(interval * easeFactor * 1.3);
  }

  repetitions += 1;
  return {
    due: Date.now() + interval * DAY_MS,
    interval,
    easeFactor,
    repetitions,
    lapses,
  };
}

/** Human-readable description of the next interval for the study UI */
export function describeInterval(grade: SrsGrade, srs: SrsData): string {
  const next = scheduleNextReview(srs, grade);
  const delta = next.due - Date.now();
  const minutes = Math.round(delta / 60000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}
