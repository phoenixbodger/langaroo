"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useSentenceTranslation } from "@/hooks/useSentenceTranslation";
import { DEFAULT_TRANSLATION_TARGET } from "@/lib/constants";
import { useSettingsStore } from "@/stores/settings-store";
import type { LanguageCode } from "@/types";

interface WordHoverContentProps {
  word: string;
  language: LanguageCode;
}

function WordHoverContent({ word, language }: WordHoverContentProps) {
  const target = useSettingsStore(
    (state) => state.translationTarget ?? DEFAULT_TRANSLATION_TARGET
  );
  const sentences = useMemo(() => [word], [word]);
  const { translations, error, engine, noEngine } = useSentenceTranslation({
    sentences,
    language,
    target,
    enabled: true,
  });

  const translation = translations?.[0];

  return (
    <div className="max-w-xs space-y-1 text-left">
      <p className="text-xs font-medium opacity-80" dir="auto">
        {word}
      </p>
      {translation ? (
        <p className="break-words text-sm leading-snug" dir="auto" lang={target}>
          {translation}
        </p>
      ) : noEngine ? (
        <p className="text-xs opacity-80">Translation is not available.</p>
      ) : error ? (
        <p className="break-words text-xs opacity-80">{error}</p>
      ) : (
        <p className="text-xs opacity-80">Translating…</p>
      )}
      <p className="text-[10px] opacity-70">Click to save to vocabulary</p>
      {engine && (
        <p className="text-[10px] opacity-60">
          {engine === "on-device"
            ? "On-device"
            : engine === "azure"
              ? "Azure"
              : "AI"}
        </p>
      )}
    </div>
  );
}

interface WordHoverTranslationProps {
  word: string;
  language: LanguageCode;
  children: ReactNode;
}

/**
 * Shows the translation of a single reader word in a tooltip on hover/focus.
 * The translation is requested only when the tooltip opens and is cached in
 * the same per-sentence cache as the full reader translation.
 */
export function WordHoverTranslation({
  word,
  language,
  children,
}: WordHoverTranslationProps) {
  const [open, setOpen] = useState(false);

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs px-3 py-2">
        {open && <WordHoverContent word={word} language={language} />}
      </TooltipContent>
    </Tooltip>
  );
}
