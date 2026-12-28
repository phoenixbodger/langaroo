"use client";

import type { ReactNode } from "react";
import { Check, Languages, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { isAnswerCorrect, type TextConverter } from "@/lib/lessons/answers";
import { cn } from "@/lib/utils";
import type { QuizQuestion } from "@/types";

interface TranslationLineProps {
  /** Target language code, e.g. "en" */
  target: string;
  className?: string;
  children: ReactNode;
}

/** Muted translation shown under a translated quiz line */
function TranslationLine({ target, className, children }: TranslationLineProps) {
  return (
    <span
      dir="auto"
      lang={target}
      className={cn("block text-sm text-muted-foreground", className)}
    >
      {children}
    </span>
  );
}

interface ComprehensionQuestionCardProps {
  /** Zero-based position in the quiz (shown as the question number) */
  index: number;
  question: QuizQuestion;
  /** Display converter for Chinese script (identity for other languages) */
  convert: TextConverter;
  /** Target language code, e.g. "en" */
  target: string;
  /** True once the quiz has been graded */
  done: boolean;
  /** Current answer text or selected option */
  answer: string | undefined;
  onAnswer: (value: string) => void;
  /** True when this question's lines should be translated */
  translateRequested: boolean;
  onToggleTranslate: () => void;
  /** True when translation is unavailable (e.g. target matches source) */
  translateDisabled?: boolean;
  /** Translation for a line key ("question", "option:0", "answer", "feedback") */
  translationFor: (lineKey: string) => string | undefined;
}

/**
 * One comprehension question: prompt, answer input, grading feedback and —
 * when requested — translations of the question, each option, the expected
 * answer and the feedback.
 */
export function ComprehensionQuestionCard({
  index,
  question,
  convert,
  target,
  done,
  answer,
  onAnswer,
  translateRequested,
  onToggleTranslate,
  translateDisabled = false,
  translationFor,
}: ComprehensionQuestionCardProps) {
  const translationForLine = (lineKey: string) =>
    translateRequested ? translationFor(lineKey) : undefined;
  const questionTranslation = translationForLine("question");
  const answerTranslation = translationForLine("answer");
  const feedbackTranslation = translationForLine("feedback");

  return (
    <li className="rounded-xl border p-4">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
        <p className="font-medium" dir="auto">
          {index + 1}. {convert(question.question)}
        </p>
        <Button
          type="button"
          variant={translateRequested ? "secondary" : "ghost"}
          size="sm"
          onClick={onToggleTranslate}
          disabled={translateDisabled}
          aria-pressed={translateRequested}
          aria-label={
            translateRequested
              ? `Hide translation for question ${index + 1}`
              : `Translate question ${index + 1}`
          }
          title={
            translateRequested
              ? "Hide translation"
              : "Translate this question and its options"
          }
          className="shrink-0"
        >
          <Languages className="h-4 w-4" />
          {translateRequested ? "Hide translation" : "Translate"}
        </Button>
      </div>
      {questionTranslation && (
        <TranslationLine target={target} className="mb-2">
          {questionTranslation}
        </TranslationLine>
      )}
      {question.type === "multiple-choice" && question.options ? (
        <div className="grid gap-2">
          {question.options.map((option, optionIndex) => {
            const selected = answer === option;
            const isAnswer =
              done &&
              question.correctAnswer !== undefined &&
              isAnswerCorrect(option, question.correctAnswer, convert);
            const optionTranslation = translationForLine(
              `option:${optionIndex}`
            );
            return (
              <button
                key={option}
                type="button"
                disabled={done}
                onClick={() => onAnswer(option)}
                dir="auto"
                className={cn(
                  "rounded-md border px-3 py-2 text-left text-sm transition-colors",
                  !done && "hover:bg-accent",
                  selected && !done && "border-primary bg-accent",
                  done && isAnswer && "border-emerald-600 bg-emerald-600/10",
                  done &&
                    selected &&
                    !isAnswer &&
                    "border-destructive bg-destructive/10"
                )}
              >
                <span className="block">{convert(option)}</span>
                {optionTranslation && (
                  <TranslationLine target={target} className="mt-0.5 text-xs">
                    {optionTranslation}
                  </TranslationLine>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <Textarea
          value={answer ?? ""}
          onChange={(event) => onAnswer(event.target.value)}
          disabled={done}
          rows={2}
          dir="auto"
          placeholder="Your answer…"
        />
      )}
      {done && (
        <div
          className={cn(
            "mt-3 rounded-md border p-2.5 text-sm",
            question.isCorrect
              ? "border-emerald-600/50 bg-emerald-600/10"
              : "border-destructive/50 bg-destructive/10"
          )}
        >
          <p className="flex items-center gap-1.5 font-medium">
            {question.isCorrect ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" /> Correct
              </>
            ) : (
              <>
                <X className="h-4 w-4 text-destructive" /> Incorrect
              </>
            )}
          </p>
          {!question.isCorrect && question.correctAnswer && (
            <div className="mt-1">
              <p>
                Expected:{" "}
                <span dir="auto">{convert(question.correctAnswer)}</span>
              </p>
              {answerTranslation && (
                <TranslationLine target={target} className="mt-0.5 text-xs">
                  {answerTranslation}
                </TranslationLine>
              )}
            </div>
          )}
          {question.feedback && (
            <div className="mt-1 text-muted-foreground">
              <p>{convert(question.feedback)}</p>
              {feedbackTranslation && (
                <TranslationLine target={target} className="mt-0.5 text-xs">
                  {feedbackTranslation}
                </TranslationLine>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

