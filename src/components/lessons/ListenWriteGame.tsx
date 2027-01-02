"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronRight,
  Lightbulb,
  Loader2,
  RotateCcw,
  Volume2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  buildListenWriteQuestion,
  buildMultipleChoice,
  DEFAULT_GAME_COUNT,
  GAME_COUNTS,
  gradeVocabAnswer,
  parseGameCount,
  pickRound,
  type GameCount,
  type ListenWriteDirection,
  type ListenWriteQuestion,
  type MultipleChoice,
} from "@/lib/lessons/vocab-games";
import { speakText } from "@/lib/tts/speak";
import { cn } from "@/lib/utils";
import type { AISettings, VocabularyList, VocabularyWord } from "@/types";

const DIRECTIONS: { value: ListenWriteDirection; label: string }[] = [
  { value: "mixed", label: "Mixed" },
  { value: "word-to-definition", label: "Word → definition" },
  { value: "definition-to-word", label: "Definition → word" },
];

interface ListenWriteGameProps {
  list: VocabularyList;
  words: VocabularyWord[];
  aiSettings: AISettings;
  aiReady: boolean;
  /** Chinese display conversion (Simplified ↔ Traditional) for words */
  convert: (text: string) => string;
  /** BCP-47 tag used to read definitions aloud (the translation target) */
  definitionLang: string;
  onExit: () => void;
}

/**
 * Listen/Write game: a word is read aloud and the learner writes its
 * definition, or a definition is read aloud and the learner writes the word.
 * A hint button turns a question into multiple choice built from the other
 * words of the list. Answers are checked locally first, then graded leniently
 * by the AI when one is configured.
 */
export function ListenWriteGame({
  list,
  words,
  aiSettings,
  aiReady,
  convert,
  definitionLang,
  onExit,
}: ListenWriteGameProps) {
  const eligibleWords = useMemo(
    () => words.filter((word) => word.definition.trim().length > 0),
    [words]
  );

  const [phase, setPhase] = useState<"setup" | "playing" | "done">("setup");
  const [direction, setDirection] =
    useState<ListenWriteDirection>("mixed");
  const [count, setCount] = useState<GameCount>(DEFAULT_GAME_COUNT);
  const [queue, setQueue] = useState<ListenWriteQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [hint, setHint] = useState<MultipleChoice | null>(null);
  const [checked, setChecked] = useState(false);
  const [wasCorrect, setWasCorrect] = useState(false);
  const [grading, setGrading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);

  const question = phase === "playing" ? queue[index] : undefined;
  const hintAvailable = eligibleWords.length > 1;

  // Read every new question aloud once it appears
  useEffect(() => {
    if (!question) return;
    speakText(question.audioText, question.audioLang);
  }, [question]);

  function resetQuestion() {
    setValue("");
    setSelected(null);
    setHint(null);
    setChecked(false);
    setWasCorrect(false);
    setFeedback(null);
  }

  function startRound() {
    if (eligibleWords.length === 0) return;
    const picked = pickRound(eligibleWords, count);
    setQueue(
      picked.map((word) =>
        buildListenWriteQuestion(word, direction, {
          convert,
          definitionLang,
        })
      )
    );
    setIndex(0);
    setCorrectCount(0);
    resetQuestion();
    setPhase("playing");
  }

  function handleHint() {
    if (!question || hint) return;
    const expectDefinition = question.kind === "definition";
    const distractors = eligibleWords
      .filter((word) => word.id !== question.word.id)
      .map((word) =>
        convert(expectDefinition ? word.definition.trim() : word.term)
      );
    const choices = buildMultipleChoice(convert(question.expected), distractors);
    if (!choices) return;
    setHint(choices);
    setSelected(null);
    setValue("");
  }

  async function handleCheck() {
    if (!question || checked || grading) return;
    const given = (hint ? selected ?? "" : value).trim();
    if (!given) return;
    const prompt =
      question.kind === "definition"
        ? `What does “${question.word.term}” mean?`
        : `Which word means “${question.word.definition}”?`;
    setGrading(true);
    try {
      const result = await gradeVocabAnswer({
        settings: aiSettings,
        language: list.language,
        question: prompt,
        expected: question.expected,
        answer: given,
        kind: question.kind,
        convert,
      });
      setWasCorrect(result.correct);
      setFeedback(result.feedback ?? null);
      setChecked(true);
      if (result.correct) setCorrectCount((current) => current + 1);
    } finally {
      setGrading(false);
    }
  }

  function handleNext() {
    if (index + 1 >= queue.length) {
      setPhase("done");
      return;
    }
    setIndex(index + 1);
    resetQuestion();
  }

  if (phase === "done") {
    const total = queue.length;
    const score = total === 0 ? 0 : Math.round((correctCount / total) * 100);
    return (
      <div className="rounded-xl border p-6 text-center sm:p-10">
        <p className="text-lg font-semibold">Game complete</p>
        <p className="mt-1 text-3xl font-bold">{score}%</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {correctCount} of {total} correct
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Button variant="outline" onClick={startRound}>
            <RotateCcw className="h-4 w-4" /> Play again
          </Button>
          <Button onClick={onExit}>Back to games</Button>
        </div>
      </div>
    );
  }

  if (phase === "setup") {
    return (
      <div className="rounded-xl border p-4 sm:p-6">
        <p className="mb-4 text-sm text-muted-foreground">
          Listen to a word and write its definition — or listen to a definition
          and write the word. Stuck? The hint button turns the question into
          multiple choice.
        </p>
        {eligibleWords.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            This list has no words with definitions yet. Add or import words in{" "}
            <Link href="/vocabulary" className="underline">
              Vocabulary
            </Link>{" "}
            first.
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-[1fr_170px_auto] sm:items-end">
              <div className="grid gap-2">
                <Label htmlFor="listen-write-direction">Direction</Label>
                <Select
                  value={direction}
                  onValueChange={(next) =>
                    setDirection(next as ListenWriteDirection)
                  }
                >
                  <SelectTrigger id="listen-write-direction">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DIRECTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="listen-write-count">Words</Label>
                <Select
                  value={String(count)}
                  onValueChange={(next) => setCount(parseGameCount(next))}
                >
                  <SelectTrigger id="listen-write-count">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GAME_COUNTS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={startRound}>Start</Button>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {eligibleWords.length}{" "}
              {eligibleWords.length === 1 ? "word" : "words"} with definitions
              in this list
              {aiReady
                ? ""
                : " · AI is not configured, so answers are checked locally"}
            </p>
          </>
        )}
      </div>
    );
  }

  if (!question) return null;
  const word = question.word;
  const convertedTerm = convert(word.term);
  const correctAnswer = convert(question.expected);
  const canCheck = hint ? selected !== null : value.trim().length > 0;

  return (
    <div className="rounded-xl border p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Question {index + 1} of {queue.length}
        </span>
        <span>{correctCount} correct</span>
      </div>
      <Progress value={(index / queue.length) * 100} className="mb-5" />

      <p className="mb-3 text-lg font-medium">{question.instruction}</p>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => speakText(question.audioText, question.audioLang)}
        >
          <Volume2 className="h-4 w-4" /> Listen
        </Button>
        <span className="text-xs text-muted-foreground">
          Press to hear it again
        </span>
      </div>

      {hint ? (
        <div className="grid gap-2">
          {hint.options.map((option, optionIndex) => {
            const isAnswer = checked && optionIndex === hint.correctIndex;
            const isSelected = selected === option;
            return (
              <button
                key={option}
                type="button"
                disabled={checked || grading}
                onClick={() => setSelected(option)}
                dir="auto"
                className={cn(
                  "rounded-md border px-4 py-2.5 text-left transition-colors",
                  !checked && "hover:bg-accent",
                  isSelected && !checked && "border-primary bg-accent",
                  checked && isAnswer && "border-emerald-600 bg-emerald-600/10",
                  checked &&
                    isSelected &&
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
        <>
          <Input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !checked) void handleCheck();
            }}
            disabled={checked || grading}
            dir="auto"
            placeholder={
              question.kind === "definition"
                ? "Type the definition…"
                : "Type the word…"
            }
            className="text-base"
            aria-label="Your answer"
            autoFocus
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleHint}
              disabled={!hintAvailable || checked || grading}
              title={
                hintAvailable
                  ? "Turn this question into multiple choice"
                  : "Add more words to this list to use hints"
              }
            >
              <Lightbulb className="h-4 w-4" /> Hint — multiple choice
            </Button>
            <span className="text-xs text-muted-foreground">
              Enter to check
            </span>
          </div>
        </>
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
              Answer: <span dir="auto">{correctAnswer}</span>
            </p>
          )}
          <p className="mt-1 text-muted-foreground">
            <span className="font-medium text-foreground" dir="auto">
              {convertedTerm}
            </span>
            {word.phonetics ? ` /${word.phonetics}/` : ""} —{" "}
            <span dir="auto">{convert(word.definition)}</span>
          </p>
          {feedback && (
            <p className="mt-1" dir="auto">
              {feedback}
            </p>
          )}
        </div>
      )}

      <div className="mt-5 flex justify-end gap-2">
        {!checked ? (
          <Button
            onClick={() => void handleCheck()}
            disabled={!canCheck || grading}
          >
            {grading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Checking…
              </>
            ) : (
              "Check"
            )}
          </Button>
        ) : (
          <Button onClick={handleNext}>
            {index + 1 >= queue.length ? "Finish" : "Next"}
            <ChevronRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
