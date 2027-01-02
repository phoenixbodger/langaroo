"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Headphones, Languages, Puzzle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ChineseScriptSelect } from "@/components/lessons/ChineseScriptSelect";
import { ListenWriteGame } from "@/components/lessons/ListenWriteGame";
import { TranslateGame } from "@/components/lessons/TranslateGame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useChineseScript } from "@/hooks/useChineseScript";
import { useVocabulary } from "@/hooks/useVocabulary";
import { isAIConfigured } from "@/lib/ai/client";
import { generateVocabularySentences, termsInText } from "@/lib/ai/sentences";
import {
  DEFAULT_TRANSLATION_TARGET,
  getLanguage,
  TRANSLATION_TARGETS,
  translationTargetTtsLang,
} from "@/lib/constants";
import { useSettingsStore } from "@/stores/settings-store";
import type {
  VocabularyList,
  VocabularySentence,
  VocabularyWord,
} from "@/types";

type GameId = "listen-write" | "translate";

const GAMES: {
  id: GameId;
  title: string;
  description: string;
  icon: typeof Headphones;
}[] = [
  {
    id: "listen-write",
    title: "Listen / Write",
    description:
      "Listen to a word and write its definition — or hear a definition and write the word. Stuck? A hint turns the question into multiple choice.",
    icon: Headphones,
  },
  {
    id: "translate",
    title: "Translate",
    description:
      "Translate the AI practice sentences written from the words of this list. If the list has none yet, generate a batch on the spot.",
    icon: Languages,
  },
];

export default function VocabularyLessonsPage() {
  const activeLanguage = useSettingsStore((state) => state.activeLanguage);
  const aiSettings = useSettingsStore((state) => state.ai);
  const translationTarget = useSettingsStore(
    (state) => state.translationTarget ?? DEFAULT_TRANSLATION_TARGET
  );
  const { lists, words, sentences, loading, addSentences } = useVocabulary();

  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [game, setGame] = useState<GameId | null>(null);
  const [generatingListId, setGeneratingListId] = useState<string | null>(null);
  const [sentenceError, setSentenceError] = useState<string | null>(null);
  const generateControllerRef = useRef<AbortController | null>(null);

  const aiReady = isAIConfigured(aiSettings);
  const translationLabel = useMemo(
    () =>
      TRANSLATION_TARGETS.find((target) => target.code === translationTarget)
        ?.label ?? "English",
    [translationTarget]
  );

  const wordsByList = useMemo(() => {
    const map = new Map<string, VocabularyWord[]>();
    for (const word of words) {
      const bucket = map.get(word.listId);
      if (bucket) bucket.push(word);
      else map.set(word.listId, [word]);
    }
    return map;
  }, [words]);

  const sentencesByList = useMemo(() => {
    const map = new Map<string, VocabularySentence[]>();
    for (const sentence of sentences) {
      const bucket = map.get(sentence.listId);
      if (bucket) bucket.push(sentence);
      else map.set(sentence.listId, [sentence]);
    }
    for (const bucket of map.values()) {
      bucket.sort((a, b) => a.createdAt - b.createdAt);
    }
    return map;
  }, [sentences]);

  const selectedList = selectedListId
    ? lists.find((list) => list.id === selectedListId) ?? null
    : null;
  const selectedWords = selectedListId
    ? wordsByList.get(selectedListId) ?? []
    : [];
  const selectedSentences = selectedListId
    ? sentencesByList.get(selectedListId) ?? []
    : [];

  // Simplified/Traditional Chinese (no-op for other languages). An open list
  // follows the list's language, like the comprehension quizzes.
  const {
    script: chineseScript,
    convert,
    setChineseScript,
  } = useChineseScript(selectedList?.language ?? activeLanguage);

  const languageLists = useMemo(() => {
    const forLanguage = lists.filter(
      (list) => list.language === activeLanguage
    );
    return forLanguage.length > 0 ? forLanguage : lists;
  }, [lists, activeLanguage]);

  // Reset the open list when the active language changes
  useEffect(() => {
    setSelectedListId(null);
    setGame(null);
  }, [activeLanguage]);

  // Abort an in-flight sentence generation when leaving the open list
  useEffect(() => {
    return () => {
      generateControllerRef.current?.abort();
      generateControllerRef.current = null;
      setGeneratingListId(null);
      setSentenceError(null);
    };
  }, [selectedListId]);

  /** Same generation flow as the Vocabulary page: every word used at least once */
  async function handleGenerateSentences(list: VocabularyList, count: number) {
    if (generatingListId) return;
    const listWords = wordsByList.get(list.id) ?? [];
    if (listWords.length === 0) return;
    if (!aiReady) {
      setSentenceError(
        "AI is not configured. Open Settings to choose a provider."
      );
      return;
    }
    const controller = new AbortController();
    generateControllerRef.current = controller;
    setSentenceError(null);
    setGeneratingListId(list.id);
    const terms = listWords.map((word) => word.term.trim()).filter(Boolean);
    try {
      const existing = sentencesByList.get(list.id) ?? [];
      const result = await generateVocabularySentences({
        settings: aiSettings,
        language: list.language,
        words: listWords.map((word) => ({
          term: word.term,
          definition: word.definition,
        })),
        existingTexts: existing.map((sentence) => sentence.text),
        count,
        translationLabel,
        signal: controller.signal,
      });
      await addSentences(
        result.sentences.map((sentence) => ({
          listId: list.id,
          language: list.language,
          text: sentence.text,
          translation: sentence.translation,
          terms: termsInText(terms, sentence.text),
        }))
      );
      const added = result.sentences.length;
      toast.success(
        `Added ${added} ${added === 1 ? "sentence" : "sentences"} to “${
          list.name
        }”`
      );
      if (result.missing.length > 0) {
        toast.warning(`Not used yet: ${result.missing.join(", ")}`, {
          description: "Generate more sentences to include them.",
        });
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      console.error(err);
      setSentenceError(
        err instanceof Error
          ? err.message
          : "Could not generate sentences. Please try again."
      );
    } finally {
      if (generateControllerRef.current === controller) {
        generateControllerRef.current = null;
      }
      setGeneratingListId((current) =>
        current === list.id ? null : current
      );
    }
  }

  if (selectedList && game) {
    const listLanguage = getLanguage(selectedList.language);
    return (
      <div className="mx-auto w-full max-w-3xl p-4 sm:p-6">
        <Button
          variant="ghost"
          size="sm"
          className="mb-3 -ml-2"
          onClick={() => setGame(null)}
        >
          <ArrowLeft className="h-4 w-4" /> Choose another game
        </Button>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">
            {game === "listen-write" ? "Listen / Write" : "Translate"}:{" "}
            {convert(selectedList.name)}
          </h1>
          <Badge variant="secondary">
            <span aria-hidden className="mr-1">
              {listLanguage.flag}
            </span>
            {listLanguage.nativeName}
          </Badge>
          <ChineseScriptSelect
            language={selectedList.language}
            value={chineseScript}
            onChange={setChineseScript}
            className="ml-auto"
          />
        </div>

        {game === "listen-write" ? (
          <ListenWriteGame
            key={selectedList.id}
            list={selectedList}
            words={selectedWords}
            aiSettings={aiSettings}
            aiReady={aiReady}
            convert={convert}
            definitionLang={translationTargetTtsLang(translationTarget)}
            onExit={() => setGame(null)}
          />
        ) : (
          <TranslateGame
            key={selectedList.id}
            list={selectedList}
            words={selectedWords}
            sentences={selectedSentences}
            convert={convert}
            aiSettings={aiSettings}
            aiReady={aiReady}
            translationTarget={translationTarget}
            translationLabel={translationLabel}
            generating={generatingListId === selectedList.id}
            generationError={sentenceError}
            onGenerate={(count) =>
              void handleGenerateSentences(selectedList, count)
            }
            onExit={() => setGame(null)}
          />
        )}
      </div>
    );
  }

  if (selectedList) {
    const listLanguage = getLanguage(selectedList.language);
    return (
      <div className="mx-auto w-full max-w-4xl p-4 sm:p-6">
        <Button
          variant="ghost"
          size="sm"
          className="mb-3 -ml-2"
          onClick={() => {
            setSelectedListId(null);
            setGame(null);
            setSentenceError(null);
          }}
        >
          <ArrowLeft className="h-4 w-4" /> Choose another list
        </Button>
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">
                {selectedList.name}
              </h1>
              <Badge variant="secondary">
                <span aria-hidden className="mr-1">
                  {listLanguage.flag}
                </span>
                {listLanguage.nativeName}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {selectedWords.length}{" "}
              {selectedWords.length === 1 ? "word" : "words"} ·{" "}
              {selectedSentences.length} practice{" "}
              {selectedSentences.length === 1 ? "sentence" : "sentences"} ·
              pick a game
            </p>
          </div>
          <ChineseScriptSelect
            language={selectedList.language}
            value={chineseScript}
            onChange={setChineseScript}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {GAMES.map((option) => {
            const Icon = option.icon;
            return (
              <button
                key={option.id}
                type="button"
                className="group text-left"
                onClick={() => setGame(option.id)}
              >
                <Card className="h-full transition-colors group-hover:border-primary/50">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Icon className="h-4 w-4" aria-hidden /> {option.title}
                    </CardTitle>
                    <CardDescription>{option.description}</CardDescription>
                  </CardHeader>
                </Card>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl p-4 sm:p-6">
      <PageHeader
        icon={Puzzle}
        title="Vocabulary games"
        description={`Pick a vocabulary list and play with its words in ${
          getLanguage(activeLanguage).name
        }: listen and write, or translate AI practice sentences.`}
        action={
          <ChineseScriptSelect
            language={activeLanguage}
            value={chineseScript}
            onChange={setChineseScript}
          />
        }
      />

      {loading ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : languageLists.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">No vocabulary lists yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Vocabulary games use the words and practice sentences of a list.
            Create or import one in Vocabulary to start playing.
          </p>
          <Button className="mt-4" asChild>
            <Link href="/vocabulary">Open Vocabulary</Link>
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {languageLists.map((list) => {
            const language = getLanguage(list.language);
            const wordCount = (wordsByList.get(list.id) ?? []).length;
            const sentenceCount = (sentencesByList.get(list.id) ?? []).length;
            return (
              <Card key={list.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="flex items-center gap-2 text-base">
                        {list.name}
                        <Badge variant="secondary" className="shrink-0">
                          <span aria-hidden className="mr-1">
                            {language.flag}
                          </span>
                          {language.nativeName}
                        </Badge>
                      </CardTitle>
                      <CardDescription className="mt-1">
                        {wordCount} {wordCount === 1 ? "word" : "words"} ·{" "}
                        {sentenceCount} practice{" "}
                        {sentenceCount === 1 ? "sentence" : "sentences"}
                        {list.description ? ` · ${list.description}` : ""}
                      </CardDescription>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => {
                        setSelectedListId(list.id);
                        setGame(null);
                        setSentenceError(null);
                      }}
                    >
                      Choose
                    </Button>
                  </div>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
