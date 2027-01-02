"use client";

import { ArrowLeft, Plus, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useChineseScript } from "@/hooks/useChineseScript";
import { CHINESE_SCRIPTS, getLanguage } from "@/lib/constants";
import type {
  ChineseScript,
  VocabularyList,
  VocabularySentence,
  VocabularyWord,
} from "@/types";
import { PracticeSentences } from "./PracticeSentences";
import { ReviewSession } from "./ReviewSession";
import { WordRow } from "./WordRow";

interface ListDetailViewProps {
  list: VocabularyList;
  words: VocabularyWord[];
  sentences: VocabularySentence[];
  /** True while practice sentences are being generated for this list */
  generatingSentences: boolean;
  sentenceError: string | null;
  aiReady: boolean;
  onBack: () => void;
  onAddWord: () => void;
  onImportWords: () => void;
  onEditWord: (word: VocabularyWord) => void;
  onDeleteWord: (word: VocabularyWord) => void;
  onStudy: () => void;
  onGenerateSentences: (count: number) => void;
  onDeleteSentence: (sentence: VocabularySentence) => void;
}

export function ListDetailView({
  list,
  words,
  sentences,
  generatingSentences,
  sentenceError,
  aiReady,
  onBack,
  onAddWord,
  onImportWords,
  onEditWord,
  onDeleteWord,
  onStudy,
  onGenerateSentences,
  onDeleteSentence,
}: ListDetailViewProps) {
  const language = getLanguage(list.language);
  const { script, setChineseScript } = useChineseScript(list.language);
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
        <div className="flex flex-wrap items-center gap-2">
          {list.language === "zh" && (
            <Select
              value={script}
              onValueChange={(value) =>
                setChineseScript(value as ChineseScript)
              }
            >
              <SelectTrigger
                className="w-[160px]"
                aria-label="Chinese script"
                title="Chinese script"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CHINESE_SCRIPTS.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button variant="outline" onClick={onImportWords}>
            <Upload className="h-4 w-4" /> Import
          </Button>
          <Button onClick={onAddWord}>
            <Plus className="h-4 w-4" /> Add word
          </Button>
          <Button variant="outline" onClick={onStudy} disabled={dueCount === 0}>
            Study due ({dueCount})
          </Button>
        </div>
      </div>

      <Tabs defaultValue="words">
        <TabsList className="mb-4">
          <TabsTrigger value="words">Words</TabsTrigger>
          <TabsTrigger value="sentences">Sentences</TabsTrigger>
          <TabsTrigger value="review">Review</TabsTrigger>
        </TabsList>

        <TabsContent value="words">
          {words.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center">
              <p className="font-medium">This list is empty</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Add words manually, import a file, or click words while reading
                an article.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button onClick={onAddWord}>
                  <Plus className="h-4 w-4" /> Add your first word
                </Button>
                <Button variant="outline" onClick={onImportWords}>
                  <Upload className="h-4 w-4" /> Import a file
                </Button>
              </div>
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
        </TabsContent>

        <TabsContent value="sentences">
          {words.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
              This list has no words yet — add or import words to generate
              practice sentences.
            </div>
          ) : (
            <PracticeSentences
              list={list}
              words={words}
              sentences={sentences}
              generating={generatingSentences}
              error={sentenceError}
              aiReady={aiReady}
              onGenerate={onGenerateSentences}
              onDeleteSentence={onDeleteSentence}
            />
          )}
        </TabsContent>

        <TabsContent value="review">
          <ReviewSession words={words} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
