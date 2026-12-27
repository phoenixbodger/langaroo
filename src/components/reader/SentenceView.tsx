"use client";

import { forwardRef, memo } from "react";
import { Play } from "lucide-react";
import type { LanguageCode, PhoneticRun } from "@/types";
import { cn } from "@/lib/utils";
import { WordHoverTranslation } from "./WordHoverTranslation";

export type PhoneticsDisplayMode = "off" | "inline" | "ruby";

interface SentenceViewProps {
  sentence: string;
  language: LanguageCode;
  /** Translation shown under the sentence (manual or AI) */
  translation?: string;
  runs: PhoneticRun[];
  mode: PhoneticsDisplayMode;
  isSpeaking: boolean;
  /** Character range of the word currently being spoken (sentence offsets) */
  activeRange: { start: number; end: number } | null;
  sentenceIndex: number;
  onPlayFrom: () => void;
  /** Called when a word is clicked (used to save it to vocabulary) */
  onWordClick?: (run: PhoneticRun) => void;
}

function renderRun(run: PhoneticRun, mode: PhoneticsDisplayMode) {
  if (!run.isWord || !run.phonetic || mode === "off") return run.text;

  if (mode === "ruby") {
    return (
      <ruby>
        {run.text}
        <rt>{run.phonetic}</rt>
      </ruby>
    );
  }

  // inline
  return (
    <>
      {run.text}
      <span className="ml-0.5 align-baseline text-[0.62em] font-normal text-muted-foreground">
        /{run.phonetic}/
      </span>
    </>
  );
}

/**
 * Renders one sentence with optional phonetics and word-level highlighting.
 * Runs tile the sentence exactly, so character offsets from the Web Speech
 * API boundary events map directly onto runs.
 */
export const SentenceView = memo(
  forwardRef<HTMLParagraphElement, SentenceViewProps>(function SentenceView(
    {
      language,
      runs,
      translation,
      mode,
      isSpeaking,
      activeRange,
      sentenceIndex,
      onPlayFrom,
      onWordClick,
    },
    ref
  ) {
    let offset = 0;

    return (
      <p
        ref={ref}
        data-sentence-index={sentenceIndex}
        className={cn(
          "group relative rounded-md px-8 py-1.5 transition-colors duration-200",
          isSpeaking && "sentence-speaking"
        )}
      >
        <button
          type="button"
          onClick={onPlayFrom}
          aria-label={`Read from sentence ${sentenceIndex + 1} to the end`}
          title="Read from this sentence to the end"
          className="absolute left-1.5 top-2.5 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-accent-foreground focus-visible:opacity-100 group-hover:opacity-100"
        >
          <Play className="h-3.5 w-3.5" />
        </button>
        <span className="whitespace-pre-wrap">
          {runs.map((run, index) => {
            const start = offset;
            const end = offset + run.text.length;
            offset = end;
            const active =
              activeRange !== null &&
              run.isWord &&
              start < activeRange.end &&
              end > activeRange.start;
            return (
              <span
                key={index}
                className={cn(run.isWord && "reader-word", active && "word-speaking")}
              >
                {onWordClick && run.isWord ? (
                  <WordHoverTranslation word={run.text} language={language}>
                    <button
                      type="button"
                      onClick={() => onWordClick(run)}
                      className="cursor-pointer rounded-sm decoration-dotted underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                      {renderRun(run, mode)}
                    </button>
                  </WordHoverTranslation>
                ) : (
                  renderRun(run, mode)
                )}
              </span>
            );
          })}
        </span>
        {translation && (
          <span
            dir="auto"
            className="mt-1 block text-base font-normal leading-snug text-muted-foreground"
          >
            {translation}
          </span>
        )}
      </p>
    );
  })
);
