"use client";

import { Volume2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useChineseScript } from "@/hooks/useChineseScript";
import { getLanguage } from "@/lib/constants";
import { speakText } from "@/lib/tts/speak";
import { cn } from "@/lib/utils";
import type { VocabularyWord } from "@/types";

interface FlashcardProps {
  word: VocabularyWord;
  flipped: boolean;
  onFlip: () => void;
}

/** 3D flip flashcard: front = word, back = meaning */
export function Flashcard({ word, flipped, onFlip }: FlashcardProps) {
  const language = getLanguage(word.language);
  // Display only: the stored word keeps the script it was saved in
  const { convert } = useChineseScript(word.language);
  const term = convert(word.term);
  const example = word.example ? convert(word.example) : "";

  return (
    <div className="flip-card mx-auto h-72 w-full max-w-xl">
      <div
        role="button"
        tabIndex={0}
        aria-label={flipped ? "Show word" : "Show answer"}
        onClick={onFlip}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onFlip();
          }
        }}
        className={cn(
          "flip-card-inner relative h-full w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl",
          flipped && "is-flipped"
        )}
      >
        {/* Front */}
        <div className="flip-card-face absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl border bg-card p-6 text-center shadow-sm">
          <Badge variant="outline" className="text-xs">
            {language.name}
          </Badge>
          <p className="text-3xl font-semibold" dir="auto">
            {term}
          </p>
          {word.phonetics && (
            <p className="text-muted-foreground">/{word.phonetics}/</p>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation();
              speakText(term, language.ttsLang);
            }}
            aria-label="Listen"
          >
            <Volume2 className="h-4 w-4" /> Listen
          </Button>
          <p className="absolute bottom-3 text-xs text-muted-foreground">
            Click or press Space to flip
          </p>
        </div>

        {/* Back */}
        <div className="flip-card-face flip-card-back absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-y-auto rounded-xl border bg-card p-6 text-center shadow-sm">
          <p className="text-xl font-medium">{word.definition}</p>
          {example && (
            <div className="text-sm" dir="auto">
              <p className="italic">{example}</p>
              {word.exampleTranslation && (
                <p className="mt-1 text-muted-foreground">
                  {word.exampleTranslation}
                </p>
              )}
            </div>
          )}
          {word.notes && (
            <p className="text-xs text-muted-foreground">{word.notes}</p>
          )}
        </div>
      </div>
    </div>
  );
}
