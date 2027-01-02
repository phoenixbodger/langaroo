"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { shuffle } from "@/lib/lessons/vocab-games";
import type { VocabularyWord } from "@/types";
import { Flashcard, type FlashcardFront } from "./Flashcard";

interface ReviewSessionProps {
  words: VocabularyWord[];
}

const FRONT_SIDES: { value: FlashcardFront; label: string }[] = [
  { value: "term", label: "Word" },
  { value: "definition", label: "Definition" },
];

/**
 * Plain flashcard review: flip through every word of a list in any order.
 * Nothing is scheduled or graded — no SM-2 state is read or written.
 */
export function ReviewSession({ words }: ReviewSessionProps) {
  const [front, setFront] = useState<FlashcardFront>("term");
  const [flipped, setFlipped] = useState(false);
  const [order, setOrder] = useState<string[]>(() =>
    words.map((word) => word.id)
  );
  const [index, setIndex] = useState(0);

  // Cards follow the live word list (words added later are appended, deleted
  // ones dropped) while keeping the current order / shuffle.
  const cards = useMemo(() => {
    const byId = new Map(words.map((word) => [word.id, word]));
    const seen = new Set(order);
    const list = order
      .map((id) => byId.get(id))
      .filter((word): word is VocabularyWord => Boolean(word));
    for (const word of words) {
      if (!seen.has(word.id)) list.push(word);
    }
    return list;
  }, [words, order]);

  useEffect(() => {
    setOrder((current) => {
      const ids = new Set(words.map((word) => word.id));
      const next = current.filter((id) => ids.has(id));
      return next.length === current.length ? current : next;
    });
  }, [words]);

  const total = cards.length;
  const currentIndex = total === 0 ? 0 : Math.min(index, total - 1);
  const current = cards[currentIndex];

  const step = useCallback(
    (delta: number) => {
      if (total === 0) return;
      setFlipped(false);
      setIndex((value) => (Math.min(value, total - 1) + delta + total) % total);
    },
    [total]
  );

  const reshuffle = useCallback(() => {
    setFlipped(false);
    setIndex(0);
    setOrder(shuffle(cards.map((word) => word.id)));
  }, [cards]);

  const changeFront = useCallback((value: FlashcardFront) => {
    setFront(value);
    setFlipped(false);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // The flashcard handles its own Space / Enter (and prevents the default)
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName)
      ) {
        return;
      }
      if (target?.closest('[role="combobox"], [role="listbox"], [role="menu"]')) {
        return;
      }

      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        setFlipped((value) => !value);
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        step(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        step(1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [step]);

  if (!current) {
    return (
      <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
        This list has no words yet — add or import words to review them as
        flashcards.
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Front</span>
          <Select
            value={front}
            onValueChange={(value) => changeFront(value as FlashcardFront)}
          >
            <SelectTrigger
              className="w-[160px]"
              aria-label="Card side shown first"
              title="Card side shown first"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FRONT_SIDES.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={reshuffle}
          disabled={total < 2}
        >
          <Shuffle className="h-4 w-4" /> Shuffle
        </Button>
      </div>

      <Flashcard
        word={current}
        flipped={flipped}
        front={front}
        onFlip={() => setFlipped((value) => !value)}
      />

      <div className="mt-6 flex items-center justify-center gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => step(-1)}
          disabled={total < 2}
        >
          <ChevronLeft className="h-4 w-4" /> Prev
        </Button>
        <span className="text-sm tabular-nums text-muted-foreground">
          {currentIndex + 1} / {total}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => step(1)}
          disabled={total < 2}
        >
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Space to flip · ← → to move between cards
      </p>
    </div>
  );
}
