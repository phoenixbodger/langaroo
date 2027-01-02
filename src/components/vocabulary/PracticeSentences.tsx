"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Sparkles, Trash2, Volume2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useChineseScript } from "@/hooks/useChineseScript";
import {
  DEFAULT_SENTENCE_COUNT,
  findUnusedTerms,
  splitHighlightRuns,
} from "@/lib/ai/sentences";
import { getLanguage } from "@/lib/constants";
import { speakText } from "@/lib/tts/speak";
import type {
  VocabularyList,
  VocabularySentence,
  VocabularyWord,
} from "@/types";
import { ExportSentencesMenu } from "./ExportSentencesMenu";

/** Batch sizes offered in the sentence count selector */
export const SENTENCE_COUNTS = [5, 8, 12, 20];

interface PracticeSentencesProps {
  list: VocabularyList;
  words: VocabularyWord[];
  sentences: VocabularySentence[];
  /** True while a batch is being generated for this list */
  generating: boolean;
  /** Message of the last failed generation, if any */
  error: string | null;
  aiReady: boolean;
  onGenerate: (count: number) => void;
  onDeleteSentence: (sentence: VocabularySentence) => void;
}

/**
 * AI practice sentences for one vocabulary list: every word of the list is
 * used at least once, sentences may combine several words, and "Generate
 * more sentences" adds a fresh batch without discarding the stored ones.
 */
export function PracticeSentences({
  list,
  words,
  sentences,
  generating,
  error,
  aiReady,
  onGenerate,
  onDeleteSentence,
}: PracticeSentencesProps) {
  const language = getLanguage(list.language);
  const { convert } = useChineseScript(list.language);
  const [count, setCount] = useState(DEFAULT_SENTENCE_COUNT);

  if (words.length === 0) return null;

  const terms = Array.from(
    new Set(words.map((word) => word.term.trim()).filter(Boolean))
  );
  const unused = findUnusedTerms(
    terms,
    sentences.map((sentence) => sentence.text)
  );
  const usedCount = terms.length - unused.length;
  const convertedTerms = terms.map(convert);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="min-w-0">
          <CardTitle className="text-base">Practice sentences</CardTitle>
          <CardDescription>
            {sentences.length === 0
              ? `AI writes ${language.name} sentences that use your words — every word at least once.`
              : `${sentences.length} ${
                  sentences.length === 1 ? "sentence" : "sentences"
                } · ${usedCount} of ${terms.length} ${
                  terms.length === 1 ? "word" : "words"
                } used`}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {sentences.length > 0 && (
            <ExportSentencesMenu list={list} sentences={sentences} />
          )}
          <Select
            value={String(count)}
            onValueChange={(value) => setCount(Number(value))}
            disabled={generating}
          >
            <SelectTrigger
              className="w-[140px]"
              aria-label="Sentences per batch"
              title="Sentences per batch"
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
          <Button
            onClick={() => onGenerate(count)}
            disabled={!aiReady || generating}
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Generating…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {sentences.length === 0
                  ? "Generate sentences"
                  : "Generate more sentences"}
              </>
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="grid gap-3">
        {!aiReady && (
          <p className="rounded-md border border-dashed p-3 text-sm">
            AI is not configured yet.{" "}
            <Link href="/settings" className="underline">
              Open Settings
            </Link>{" "}
            to add an OpenAI / OpenRouter key or connect a local Ollama or
            llama.cpp server.
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        {sentences.length > 0 && unused.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Not used yet:{" "}
            <span className="font-medium">{unused.join(", ")}</span> — generate
            more sentences to include {unused.length === 1 ? "it" : "them"}.
          </p>
        )}

        {sentences.length === 0 ? (
          generating ? null : (
            <p className="text-sm text-muted-foreground">
              No sentences yet. Choose how many to generate and press{" "}
              <span className="font-medium">Generate sentences</span>.
            </p>
          )
        ) : (
          <ul className="flex flex-col gap-2">
            {sentences.map((sentence) => (
              <SentenceRow
                key={sentence.id}
                sentence={sentence}
                convertedTerms={convertedTerms}
                convert={convert}
                ttsLang={language.ttsLang}
                onDelete={onDeleteSentence}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

interface SentenceRowProps {
  sentence: VocabularySentence;
  /** List words in the displayed script */
  convertedTerms: string[];
  convert: (text: string) => string;
  ttsLang: string;
  onDelete: (sentence: VocabularySentence) => void;
}

function SentenceRow({
  sentence,
  convertedTerms,
  convert,
  ttsLang,
  onDelete,
}: SentenceRowProps) {
  const text = convert(sentence.text);
  const runs = splitHighlightRuns(text, convertedTerms);

  return (
    <li className="flex items-start gap-3 rounded-lg border p-3">
      <div className="min-w-0 flex-1">
        <p className="leading-relaxed" dir="auto">
          {runs.map((run, index) =>
            run.isTerm ? (
              <mark
                key={index}
                className="rounded bg-primary/15 px-0.5 font-medium text-inherit"
              >
                {run.text}
              </mark>
            ) : (
              <span key={index}>{run.text}</span>
            )
          )}
        </p>
        {sentence.translation && (
          <p className="mt-1 text-sm text-muted-foreground" dir="auto">
            {sentence.translation}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Listen to sentence"
          onClick={() => speakText(text, ttsLang)}
        >
          <Volume2 className="h-4 w-4" />
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive hover:text-destructive"
              aria-label="Delete sentence"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this sentence?</AlertDialogTitle>
              <AlertDialogDescription>
                “{text}” will be removed from this list.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => onDelete(sentence)}>
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  );
}

