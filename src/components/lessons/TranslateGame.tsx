"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronRight,
  Loader2,
  RotateCcw,
  Sparkles,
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
import { SENTENCE_COUNTS } from "@/components/vocabulary/PracticeSentences";
import { ExportSentencesMenu } from "@/components/vocabulary/ExportSentencesMenu";
import { DEFAULT_SENTENCE_COUNT, splitHighlightRuns } from "@/lib/ai/sentences";
import { getLanguage } from "@/lib/constants";
import {
  buildTranslateQuestion,
  DEFAULT_GAME_COUNT,
  GAME_COUNTS,
  gradeVocabAnswer,
  parseGameCount,
  pickRound,
  type GameCount,
  type TranslateDirection,
  type TranslateQuestion,
} from "@/lib/lessons/vocab-games";
import { speakText } from "@/lib/tts/speak";
import { cn } from "@/lib/utils";
import type {
  AISettings,
  VocabularyList,
  VocabularySentence,
  VocabularyWord,
} from "@/types";

interface TranslateGameProps {
  list: VocabularyList;
  words: VocabularyWord[];
  sentences: VocabularySentence[];
  /** Chinese display conversion (Simplified ↔ Traditional) */
  convert: (text: string) => string;
  aiSettings: AISettings;
  aiReady: boolean;
  /** Code of the translation target in Settings (e.g. "en") */
  translationTarget: string;
  /** English label of the translation target (e.g. "English") */
  translationLabel: string;
  /** True while a sentence batch is being generated for this list */
  generating: boolean;
  generationError: string | null;
  onGenerate: (count: number) => void;
  onExit: () => void;
}

/**
 * Translate game: plays the AI practice sentences stored with a vocabulary
 * list. Each question shows either the target-language sentence (translated
 * into the learner's language) or the stored translation (written out in the
 * target language); "mixed" picks per question. When the list has no usable
 * sentences yet, the learner generates a batch right here, the same way the
 * Vocabulary page does.
 */
export function TranslateGame({
  list,
  words,
  sentences,
  convert,
  aiSettings,
  aiReady,
  translationTarget,
  translationLabel,
  generating,
  generationError,
  onGenerate,
  onExit,
}: TranslateGameProps) {
  const language = getLanguage(list.language);
  const eligible = useMemo(
    () =>
      sentences.filter((sentence) =>
        Boolean(sentence.text.trim() && sentence.translation?.trim())
      ),
    [sentences]
  );
  const convertedTerms = useMemo(
    () =>
      Array.from(
        new Set(words.map((word) => convert(word.term.trim())).filter(Boolean))
      ),
    [words, convert]
  );
  const sameLanguage = list.language === translationTarget;

  const [phase, setPhase] = useState<"setup" | "playing" | "done">("setup");
  const [direction, setDirection] = useState<TranslateDirection>("mixed");
  const [count, setCount] = useState<GameCount>(DEFAULT_GAME_COUNT);
  const [generateCount, setGenerateCount] = useState(DEFAULT_SENTENCE_COUNT);
  const [queue, setQueue] = useState<TranslateQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState("");
  const [checked, setChecked] = useState(false);
  const [wasCorrect, setWasCorrect] = useState(false);
  const [grading, setGrading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);

  const question = phase === "playing" ? queue[index] : undefined;

  const directionOptions: { value: TranslateDirection; label: string }[] = [
    { value: "mixed", label: "Mixed" },
    {
      value: "target-to-translation",
      label: `${language.name} → ${translationLabel}`,
    },
    {
      value: "translation-to-target",
      label: `${translationLabel} → ${language.name}`,
    },
  ];

  function resetQuestion() {
    setValue("");
    setChecked(false);
    setWasCorrect(false);
    setFeedback(null);
  }

  function startRound() {
    if (eligible.length === 0) return;
    const picked = pickRound(eligible, count);
    setQueue(
      picked.map((sentence) =>
        buildTranslateQuestion(sentence, direction, {
          convert,
          languageName: language.name,
          translationLabel,
        })
      )
    );
    setIndex(0);
    setCorrectCount(0);
    resetQuestion();
    setPhase("playing");
  }

  async function handleCheck() {
    if (!question || checked || grading) return;
    const given = value.trim();
    if (!given) return;
    const rawPrompt =
      question.direction === "target-to-translation"
        ? question.sentence.text
        : question.sentence.translation ?? "";
    setGrading(true);
    try {
      const result = await gradeVocabAnswer({
        settings: aiSettings,
        language: list.language,
        question: `${question.instruction}: ${rawPrompt}`,
        expected: question.expected,
        answer: given,
        kind: "translation",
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
    if (eligible.length === 0) {
      return (
        <div className="rounded-xl border p-4 sm:p-6">
          <p className="mb-4 text-sm text-muted-foreground">
            The Translate game uses AI practice sentences built from this
            list&apos;s words. There are none yet — generate a batch and it is
            saved with the list, just like in Vocabulary.
          </p>
          {!aiReady && (
            <div className="mb-4 rounded-md border border-dashed p-3 text-sm">
              AI is not configured yet.{" "}
              <Link href="/settings" className="underline">
                Open Settings
              </Link>{" "}
              to add an OpenAI / OpenRouter key or connect a local Ollama or
              llama.cpp server.
            </div>
          )}
          <div className="flex flex-wrap items-end gap-2">
            <div className="grid gap-2">
              <Label htmlFor="translate-generate-count">Sentences</Label>
              <Select
                value={String(generateCount)}
                onValueChange={(next) => setGenerateCount(Number(next))}
                disabled={generating}
              >
                <SelectTrigger
                  id="translate-generate-count"
                  className="w-[150px]"
                  aria-label="Sentences per batch"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SENTENCE_COUNTS.map((option) => (
                    <SelectItem key={option} value={String(option)}>
                      {option} sentences
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={() => onGenerate(generateCount)}
              disabled={!aiReady || generating}
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Generating…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Generate sentences
                </>
              )}
            </Button>
          </div>
          {generationError && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {generationError}
            </p>
          )}
          {sentences.length > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              {sentences.length} stored{" "}
              {sentences.length === 1 ? "sentence is" : "sentences are"} missing
              a translation and cannot be played yet. Generate a fresh batch to
              play them.
            </p>
          )}
        </div>
      );
    }

    return (
      <div className="rounded-xl border p-4 sm:p-6">
        {sameLanguage && (
          <p className="mb-4 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
            The translation target in Settings matches this list&apos;s
            language, so both sides are in {language.name}.{" "}
            <Link href="/settings" className="underline">
              Open Settings
            </Link>{" "}
            to choose another target language for the Translate game.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-[1fr_170px_auto] sm:items-end">
          <div className="grid gap-2">
            <Label htmlFor="translate-direction">Direction</Label>
            <Select
              value={direction}
              onValueChange={(next) => setDirection(next as TranslateDirection)}
            >
              <SelectTrigger id="translate-direction">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {directionOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="translate-count">Sentences</Label>
            <Select
              value={String(count)}
              onValueChange={(next) => setCount(parseGameCount(next))}
            >
              <SelectTrigger id="translate-count">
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
          <div className="flex flex-wrap items-center gap-2">
            <ExportSentencesMenu list={list} sentences={sentences} />
            <Button onClick={startRound}>Start</Button>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {eligible.length} {eligible.length === 1 ? "sentence" : "sentences"}{" "}
          ready · AI practice sentences generated from the words of this list
        </p>
      </div>
    );
  }

  if (!question) return null;
  const sentence = question.sentence;
  const runs = splitHighlightRuns(convert(sentence.text), convertedTerms);
  const canCheck = value.trim().length > 0;

  return (
    <div className="rounded-xl border p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Question {index + 1} of {queue.length}
        </span>
        <span>{correctCount} correct</span>
      </div>
      <Progress value={(index / queue.length) * 100} className="mb-5" />

      <p className="mb-2 text-sm font-medium text-muted-foreground">
        {question.instruction}
      </p>
      <div className="mb-4 rounded-lg border p-4">
        <p className="text-lg leading-relaxed" dir="auto">
          {question.prompt}
        </p>
        {question.canListen && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2 -ml-2"
            onClick={() => speakText(question.prompt, language.ttsLang)}
          >
            <Volume2 className="h-4 w-4" /> Listen
          </Button>
        )}
      </div>

      <Input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !checked) void handleCheck();
        }}
        disabled={checked || grading}
        dir="auto"
        placeholder={
          question.direction === "target-to-translation"
            ? `Type the translation in ${translationLabel}…`
            : `Write the sentence in ${language.name}…`
        }
        className="text-base"
        aria-label="Your answer"
        autoFocus
      />
      <p className="mt-2 text-xs text-muted-foreground">Enter to check</p>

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
              Answer: <span dir="auto">{convert(question.expected)}</span>
            </p>
          )}
          <p className="mt-2 leading-relaxed" dir="auto">
            {runs.map((run, runIndex) =>
              run.isTerm ? (
                <mark
                  key={runIndex}
                  className="rounded bg-primary/15 px-0.5 font-medium text-inherit"
                >
                  {run.text}
                </mark>
              ) : (
                <span key={runIndex}>{run.text}</span>
              )
            )}
          </p>
          {sentence.translation && (
            <p className="mt-1 text-muted-foreground" dir="auto">
              {sentence.translation}
            </p>
          )}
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
