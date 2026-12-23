"use client";

import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { describeInterval } from "@/lib/srs";
import { cn } from "@/lib/utils";
import type { SrsGrade, VocabularyWord } from "@/types";
import { Flashcard } from "./Flashcard";

interface StudySessionProps {
  queue: VocabularyWord[];
  onGrade: (word: VocabularyWord, grade: SrsGrade) => void;
  onExit: () => void;
}

const GRADES: {
  grade: SrsGrade;
  label: string;
  className: string;
  key: string;
}[] = [
  {
    grade: "again",
    label: "Again",
    className: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
    key: "1",
  },
  {
    grade: "hard",
    label: "Hard",
    className: "bg-amber-500 text-white hover:bg-amber-500/90",
    key: "2",
  },
  {
    grade: "good",
    label: "Good",
    className: "bg-emerald-600 text-white hover:bg-emerald-600/90",
    key: "3",
  },
  {
    grade: "easy",
    label: "Easy",
    className: "bg-sky-600 text-white hover:bg-sky-600/90",
    key: "4",
  },
];

export function StudySession({ queue, onGrade, onExit }: StudySessionProps) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState<Record<SrsGrade, number>>({
    again: 0,
    hard: 0,
    good: 0,
    easy: 0,
  });

  const current = queue[index];
  const finished = index >= queue.length;

  const grade = useCallback(
    (value: SrsGrade) => {
      if (!current) return;
      onGrade(current, value);
      setResults((prev) => ({ ...prev, [value]: prev[value] + 1 }));
      setFlipped(false);
      setIndex((i) => i + 1);
    },
    [current, onGrade]
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (finished) return;
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA"].includes(target.tagName)) return;

      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        setFlipped((f) => !f);
        return;
      }
      if (!flipped) return;
      const match = GRADES.find((g) => g.key === event.key);
      if (match) {
        event.preventDefault();
        grade(match.grade);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [flipped, finished, grade]);

  if (finished) {
    const total =
      results.again + results.hard + results.good + results.easy;
    return (
      <div className="mx-auto flex max-w-md flex-col items-center p-10 text-center">
        <h2 className="text-2xl font-bold">
          {queue.length === 0 ? "Nothing due" : "Session complete"}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {queue.length === 0
            ? "There are no words due for review right now. Come back later or add new words."
            : `You reviewed ${total} ${total === 1 ? "word" : "words"}.`}
        </p>
        {total > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
            <span>Again {results.again}</span>
            <span aria-hidden>·</span>
            <span>Hard {results.hard}</span>
            <span aria-hidden>·</span>
            <span>Good {results.good}</span>
            <span aria-hidden>·</span>
            <span>Easy {results.easy}</span>
          </div>
        )}
        <Button className="mt-6" onClick={onExit}>
          Back to vocabulary
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl p-4 sm:p-6">
      <div className="mb-3 flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onExit}>
          <X className="h-4 w-4" /> Exit
        </Button>
        <span className="text-sm text-muted-foreground">
          {index + 1} / {queue.length}
        </span>
      </div>
      <Progress value={(index / queue.length) * 100} className="mb-6" />

      {current && (
        <Flashcard
          word={current}
          flipped={flipped}
          onFlip={() => setFlipped((f) => !f)}
        />
      )}

      {flipped && current ? (
        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {GRADES.map((option) => (
            <button
              key={option.grade}
              type="button"
              onClick={() => grade(option.grade)}
              className={cn(
                "rounded-md px-4 py-3 text-sm font-medium transition-colors",
                option.className
              )}
            >
              <span className="block">{option.label}</span>
              <span className="block text-xs opacity-80">
                {describeInterval(option.grade, current.srs)}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-6 text-center">
          <Button onClick={() => setFlipped(true)}>Show answer</Button>
          <p className="mt-2 text-xs text-muted-foreground">
            Space to flip · 1–4 to grade once revealed
          </p>
        </div>
      )}
    </div>
  );
}
