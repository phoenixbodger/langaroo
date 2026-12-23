"use client";

import { ArrowLeft, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getLanguage } from "@/lib/constants";
import type { VocabularyList, VocabularyWord } from "@/types";
import { WordRow } from "./WordRow";

interface ListDetailViewProps {
  list: VocabularyList;
  words: VocabularyWord[];
  onBack: () => void;
  onAddWord: () => void;
  onEditWord: (word: VocabularyWord) => void;
  onDeleteWord: (word: VocabularyWord) => void;
  onStudy: () => void;
}

export function ListDetailView({
  list,
  words,
  onBack,
  onAddWord,
  onEditWord,
  onDeleteWord,
  onStudy,
}: ListDetailViewProps) {
  const language = getLanguage(list.language);
  const now = Date.now();
  const dueCount = words.filter((word) => word.srs.due <= now).length;

  return (
    <div className="mx-auto w-full max-w-4xl p-4 sm:p-6">
      <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={onBack}>
        <ArrowLeft className="h-4 w-4" /> All lists
      </Button>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{list.name}</h1>
            <Badge variant="secondary">
              <span aria-hidden className="mr-1">
                {language.flag}
              </span>
              {language.nativeName}
            </Badge>
          </div>
          {list.description && (
            <p className="mt-1 text-sm text-muted-foreground">
              {list.description}
            </p>
          )}
          <p className="mt-1 text-sm text-muted-foreground">
            {words.length} {words.length === 1 ? "word" : "words"} · {dueCount}{" "}
            due for review
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={onAddWord}>
            <Plus className="h-4 w-4" /> Add word
          </Button>
          <Button variant="outline" onClick={onStudy} disabled={dueCount === 0}>
            Study due ({dueCount})
          </Button>
        </div>
      </div>

      {words.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">This list is empty</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Add words manually or click words while reading an article.
          </p>
          <Button className="mt-4" onClick={onAddWord}>
            <Plus className="h-4 w-4" /> Add your first word
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {words.map((word) => (
            <WordRow
              key={word.id}
              word={word}
              onEdit={onEditWord}
              onDelete={onDeleteWord}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
