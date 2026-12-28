"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { chatCompletion, isAIConfigured } from "@/lib/ai/client";
import {
  buildVocabularyMessages,
  parseGeneratedVocabulary,
  type GeneratedVocabularyWord,
} from "@/lib/ai/vocabulary";
import {
  DEFAULT_TRANSLATION_TARGET,
  getLanguage,
  TRANSLATION_TARGETS,
} from "@/lib/constants";
import {
  createVocabularyList,
  createWord,
  listVocabularyLists,
} from "@/lib/db/vocabulary";
import { suggestWordPhonetics } from "@/lib/phonetics";
import { markdownToPlainText } from "@/lib/text";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settings-store";
import type { Article, VocabularyList } from "@/types";

const WORD_COUNTS = [10, 15, 20, 30];
const NEW_LIST = "__new__";

type VocabularyArticle = Pick<
  Article,
  "id" | "title" | "language" | "content"
>;

interface GenerateVocabularyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  article: VocabularyArticle | null;
  onCreated?: (result: { list: VocabularyList; addedCount: number }) => void;
}

/**
 * Asks the AI to pick vocabulary from an article, lets the user review the
 * generated words, and saves the selected ones to a new or existing list.
 */
export function GenerateVocabularyDialog({
  open,
  onOpenChange,
  article,
  onCreated,
}: GenerateVocabularyDialogProps) {
  const router = useRouter();
  const aiSettings = useSettingsStore((state) => state.ai);
  const translationTarget = useSettingsStore(
    (state) => state.translationTarget ?? DEFAULT_TRANSLATION_TARGET
  );
  const aiReady = isAIConfigured(aiSettings);
  const definitionLabel = useMemo(
    () =>
      TRANSLATION_TARGETS.find((target) => target.code === translationTarget)
        ?.label ?? "English",
    [translationTarget]
  );

  const [count, setCount] = useState(15);
  const [targetListId, setTargetListId] = useState<string>(NEW_LIST);
  const [newListName, setNewListName] = useState("");
  const [lists, setLists] = useState<VocabularyList[]>([]);
  const [generated, setGenerated] = useState<GeneratedVocabularyWord[] | null>(
    null
  );
  const [selected, setSelected] = useState<boolean[]>([]);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open || !article) return;
    setCount(15);
    setTargetListId(NEW_LIST);
    setNewListName(`${article.title} — vocabulary`);
    setGenerated(null);
    setSelected([]);
    setError(null);
    setGenerating(false);
    setSaving(false);
    let cancelled = false;
    setLists([]);
    listVocabularyLists(article.language)
      .then((result) => {
        if (!cancelled) setLists(result);
      })
      .catch((err) => console.error("Failed to load lists", err));
    return () => {
      cancelled = true;
    };
  }, [open, article]);

  // Abort an in-flight request when the dialog closes or unmounts
  useEffect(() => {
    if (open) return;
    abortRef.current?.abort();
    abortRef.current = null;
  }, [open]);
  useEffect(() => () => abortRef.current?.abort(), []);

  const selectedCount = selected.filter(Boolean).length;

  function toggleWord(index: number) {
    setSelected((prev) =>
      prev.map((value, i) => (i === index ? !value : value))
    );
  }

  async function handleGenerate() {
    if (!article || generating || saving) return;
    if (!aiReady) {
      setError("AI is not configured. Open Settings to choose a provider.");
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    setGenerating(true);
    setGenerated(null);
    setSelected([]);
    try {
      const raw = await chatCompletion({
        settings: aiSettings,
        messages: buildVocabularyMessages(
          article.language,
          article.title,
          markdownToPlainText(article.content),
          count,
          definitionLabel
        ),
        signal: controller.signal,
      });
      const words = parseGeneratedVocabulary(raw);
      if (words.length === 0) {
        throw new Error(
          "The model did not return usable vocabulary. Try again."
        );
      }
      setGenerated(words);
      setSelected(words.map(() => true));
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setError(
        err instanceof Error ? err.message : "Failed to generate vocabulary."
      );
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setGenerating(false);
    }
  }

  async function handleSave() {
    if (!article || !generated || saving) return;
    const chosen = generated.filter((_, index) => selected[index]);
    if (chosen.length === 0) {
      setError("Select at least one word to save.");
      return;
    }
    const creatingList = targetListId === NEW_LIST;
    const name = newListName.trim();
    if (creatingList && !name) {
      setError("Give the new list a name.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const list = creatingList
        ? await createVocabularyList({
            name,
            language: article.language,
            description: `Vocabulary from “${article.title}”`,
          })
        : lists.find((item) => item.id === targetListId);
      if (!list) throw new Error("Choose a list to save to.");
      for (const word of chosen) {
        const phonetics =
          word.phonetics ||
          (await suggestWordPhonetics(article.language, word.term));
        await createWord({
          listId: list.id,
          language: article.language,
          term: word.term,
          definition: word.definition,
          phonetics: phonetics || undefined,
          example: word.example,
          exampleTranslation: word.exampleTranslation,
          tags: [],
        });
      }
      const added = chosen.length;
      toast.success(
        `Added ${added} ${added === 1 ? "word" : "words"} to “${list.name}”`,
        {
          action: {
            label: "Open list",
            onClick: () => router.push(`/vocabulary?list=${list.id}`),
          },
        }
      );
      onCreated?.({ list, addedCount: added });
      onOpenChange(false);
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Could not save the vocabulary list. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  const language = article ? getLanguage(article.language) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Generate vocabulary</DialogTitle>
          <DialogDescription>
            {article && language
              ? `AI picks useful ${language.name} words from “${article.title}”. Review the list before saving.`
              : "Pick an article first."}
          </DialogDescription>
        </DialogHeader>

        {article && (
          <div className="grid gap-4">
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="vocab-count">Number of words</Label>
                <Select
                  value={String(count)}
                  onValueChange={(value) => setCount(Number(value))}
                  disabled={generating || saving}
                >
                  <SelectTrigger id="vocab-count">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {WORD_COUNTS.map((option) => (
                      <SelectItem key={option} value={String(option)}>
                        {option} words
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="vocab-target-list">Save to</Label>
                <Select
                  value={targetListId}
                  onValueChange={setTargetListId}
                  disabled={generating || saving}
                >
                  <SelectTrigger id="vocab-target-list">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NEW_LIST}>New list</SelectItem>
                    {lists.map((list) => (
                      <SelectItem key={list.id} value={list.id}>
                        {list.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {targetListId === NEW_LIST && (
              <div className="grid gap-2">
                <Label htmlFor="vocab-list-name">New list name</Label>
                <Input
                  id="vocab-list-name"
                  value={newListName}
                  onChange={(event) => setNewListName(event.target.value)}
                  disabled={saving}
                />
              </div>
            )}

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            {generated ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">
                    {generated.length}{" "}
                    {generated.length === 1 ? "word" : "words"} found — uncheck
                    any you don&apos;t want
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleGenerate()}
                    disabled={generating || saving}
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Regenerate
                  </Button>
                </div>
                <ul className="flex flex-col gap-2">
                  {generated.map((word, index) => {
                    const isSelected = selected[index] ?? false;
                    return (
                      <li key={`${word.term}-${index}`}>
                        <label
                          className={cn(
                            "flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors",
                            isSelected
                              ? "border-primary/50 bg-accent/40"
                              : "opacity-60"
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleWord(index)}
                            disabled={saving}
                            className="mt-1 h-4 w-4 accent-primary"
                            aria-label={`Include ${word.term}`}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-baseline gap-2">
                              <span className="font-medium" dir="auto">
                                {word.term}
                              </span>
                              {word.phonetics && (
                                <span
                                  className="text-xs text-muted-foreground"
                                  dir="auto"
                                >
                                  {word.phonetics}
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block text-sm" dir="auto">
                              {word.definition}
                            </span>
                            {word.example && (
                              <span
                                className="mt-1 block text-xs text-muted-foreground"
                                dir="auto"
                              >
                                {word.example}
                                {word.exampleTranslation && (
                                  <span className="block">
                                    {word.exampleTranslation}
                                  </span>
                                )}
                              </span>
                            )}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Choose how many words to extract, then generate a list from this
                article. Definitions will be in {definitionLabel}.
              </p>
            )}
          </div>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          {generated ? (
            <Button
              onClick={() => void handleSave()}
              disabled={saving || generating || selectedCount === 0}
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Saving…
                </>
              ) : (
                `Save ${selectedCount} ${
                  selectedCount === 1 ? "word" : "words"
                }`
              )}
            </Button>
          ) : (
            <Button
              onClick={() => void handleGenerate()}
              disabled={!aiReady || generating || !article}
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Generating…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Generate
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

