"use client";

import { useState } from "react";
import { Check, ChevronRight, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { normalizeAnswer } from "@/lib/ai/prompts";
import { cn } from "@/lib/utils";
import type { LessonExercise } from "@/types";

interface ExercisePlayerProps {
  exercises: LessonExercise[];
  onComplete: (score: number) => void;
  onExit?: () => void;
}

function isCorrect(given: string, expected: string): boolean {
  const normalized = normalizeAnswer(given);
  if (!normalized) return false;
  return expected
    .split("|")
    .map((alternative) => normalizeAnswer(alternative))
    .filter(Boolean)
    .some((alternative) => alternative === normalized);
}

export function ExercisePlayer({
  exercises,
  onComplete,
  onExit,
}: ExercisePlayerProps) {
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState("");
  const [checked, setChecked] = useState(false);
  const [wasCorrect, setWasCorrect] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);

  const exercise = exercises[index];
  const total = exercises.length;

  function handleCheck() {
    if (!exercise || !value.trim()) return;
    const correct = isCorrect(value, exercise.answer);
    setWasCorrect(correct);
    setChecked(true);
    if (correct) setCorrectCount((count) => count + 1);
  }

  function handleNext() {
    if (index + 1 >= total) {
      setDone(true);
      onComplete(total === 0 ? 0 : Math.round((correctCount / total) * 100));
      return;
    }
    setIndex(index + 1);
    setValue("");
    setChecked(false);
    setWasCorrect(false);
  }

  function handleRestart() {
    setIndex(0);
    setValue("");
    setChecked(false);
    setWasCorrect(false);
    setCorrectCount(0);
    setDone(false);
  }

  if (done) {
    const score = total === 0 ? 0 : Math.round((correctCount / total) * 100);
    return (
      <div className="rounded-xl border p-6 text-center">
        <p className="text-lg font-semibold">Lesson complete</p>
        <p className="mt-1 text-3xl font-bold">{score}%</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {correctCount} of {total} correct
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Button variant="outline" onClick={handleRestart}>
            <RotateCcw className="h-4 w-4" /> Try again
          </Button>
          {onExit && <Button onClick={onExit}>Continue</Button>}
        </div>
      </div>
    );
  }

  if (!exercise) return null;
  const alternatives = exercise.answer.split("|").map((a) => a.trim());

  return (
    <div className="rounded-xl border p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Exercise {index + 1} of {total}
        </span>
        <span>{correctCount} correct</span>
      </div>
      <Progress value={(index / total) * 100} className="mb-5" />

      <p className="mb-3 text-lg font-medium" dir="auto">
        {exercise.prompt}
      </p>

      {exercise.type === "multiple-choice" && exercise.options ? (
        <div className="grid gap-2">
          {exercise.options.map((option) => {
            const selected = value === option;
            const isAnswer =
              checked &&
              alternatives.some(
                (alt) => normalizeAnswer(alt) === normalizeAnswer(option)
              );
            return (
              <button
                key={option}
                type="button"
                disabled={checked}
                onClick={() => setValue(option)}
                dir="auto"
                className={cn(
                  "rounded-md border px-4 py-2.5 text-left transition-colors",
                  !checked && "hover:bg-accent",
                  selected && !checked && "border-primary bg-accent",
                  checked && isAnswer && "border-emerald-600 bg-emerald-600/10",
                  checked &&
                    selected &&
                    !isAnswer &&
                    "border-destructive bg-destructive/10"
                )}
              >
                {option}
              </button>
            );
          })}
        </div>
      ) : (
        <Input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !checked) handleCheck();
          }}
          disabled={checked}
          dir="auto"
          placeholder="Type your answer…"
          className="text-base"
          aria-label="Your answer"
        />
      )}

      {checked && (
        <div
          className={cn(
            "mt-4 rounded-md border p-3 text-sm",
            wasCorrect
              ? "border-emerald-600/50 bg-emerald-600/10"
              : "border-destructive/50 bg-destructive/10"
          )}
        >
          <p className="flex items-center gap-1.5 font-medium">
            {wasCorrect ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" /> Correct
              </>
            ) : (
              <>
                <X className="h-4 w-4 text-destructive" /> Not quite
              </>
            )}
          </p>
          {!wasCorrect && (
            <p className="mt-1">
              Answer: <span dir="auto">{alternatives.join(" / ")}</span>
            </p>
          )}
          {exercise.explanation && (
            <p className="mt-1 text-muted-foreground">{exercise.explanation}</p>
          )}
        </div>
      )}

      <div className="mt-5 flex justify-end gap-2">
        {!checked ? (
          <Button onClick={handleCheck} disabled={!value.trim()}>
            Check
          </Button>
        ) : (
          <Button onClick={handleNext}>
            {index + 1 >= total ? "Finish" : "Next"}
            <ChevronRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
