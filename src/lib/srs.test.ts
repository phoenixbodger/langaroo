import { describe, expect, it } from "vitest";
import { describeInterval, initialSrsData, scheduleNextReview } from "./srs";
import type { SrsData } from "@/types";

describe("srs", () => {
  it("initial state is due now with ease factor 2.5", () => {
    const srs = initialSrsData();
    expect(srs.easeFactor).toBe(2.5);
    expect(srs.repetitions).toBe(0);
    expect(srs.interval).toBe(0);
    expect(srs.due).toBeLessThanOrEqual(Date.now());
  });

  it("again resets repetitions and counts a lapse", () => {
    const before: SrsData = {
      due: 0,
      interval: 10,
      easeFactor: 2.5,
      repetitions: 3,
      lapses: 0,
    };
    const next = scheduleNextReview(before, "again");
    expect(next.repetitions).toBe(0);
    expect(next.lapses).toBe(1);
    expect(next.easeFactor).toBeCloseTo(2.3);
    expect(next.due).toBeGreaterThan(Date.now());
  });

  it("good graduates intervals: 1 day, 6 days, then interval × ease factor", () => {
    let srs = initialSrsData();
    srs = scheduleNextReview(srs, "good");
    expect(srs.interval).toBe(1);
    srs = scheduleNextReview(srs, "good");
    expect(srs.interval).toBe(6);
    srs = scheduleNextReview(srs, "good");
    expect(srs.interval).toBe(Math.round(6 * 2.5));
    expect(srs.repetitions).toBe(3);
  });

  it("hard and easy adjust the ease factor and interval", () => {
    const base: SrsData = {
      due: 0,
      interval: 4,
      easeFactor: 2.5,
      repetitions: 2,
      lapses: 0,
    };
    const hard = scheduleNextReview(base, "hard");
    expect(hard.easeFactor).toBeCloseTo(2.35);
    expect(hard.interval).toBe(Math.round(4 * 1.2));

    const easy = scheduleNextReview(base, "easy");
    expect(easy.easeFactor).toBeCloseTo(2.65);
    expect(easy.interval).toBe(Math.round(4 * 2.65 * 1.3));
  });

  it("keeps the ease factor within [1.3, 3.0]", () => {
    const low = scheduleNextReview(
      { due: 0, interval: 1, easeFactor: 1.3, repetitions: 1, lapses: 0 },
      "hard"
    );
    expect(low.easeFactor).toBeGreaterThanOrEqual(1.3);

    const high = scheduleNextReview(
      { due: 0, interval: 1, easeFactor: 3.0, repetitions: 1, lapses: 0 },
      "easy"
    );
    expect(high.easeFactor).toBeLessThanOrEqual(3.0);
  });

  it("describeInterval formats minutes and days", () => {
    const srs = initialSrsData();
    expect(describeInterval("again", srs)).toBe("10m");
    expect(describeInterval("good", srs)).toBe("1d");
    expect(describeInterval("easy", srs)).toBe("3d");
  });
});
