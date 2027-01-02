"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bookmark, Plus, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ListDetailView } from "@/components/vocabulary/ListDetailView";
import { StudySession } from "@/components/vocabulary/StudySession";
import {
  VocabularyImportDialog,
  type VocabularyImportValues,
} from "@/components/vocabulary/VocabularyImportDialog";
import { VocabularyListCard } from "@/components/vocabulary/VocabularyListCard";
import { VocabularyListForm } from "@/components/vocabulary/VocabularyListForm";
import { WordForm } from "@/components/vocabulary/WordForm";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useHydrated } from "@/hooks/useHydrated";
import { useVocabulary } from "@/hooks/useVocabulary";
import { isAIConfigured } from "@/lib/ai/client";
import {
  generateVocabularySentences,
  termsInText,
} from "@/lib/ai/sentences";
import {
  DEFAULT_TRANSLATION_TARGET,
  getLanguage,
  LANGUAGES,
  TRANSLATION_TARGETS,
} from "@/lib/constants";
import { useSettingsStore } from "@/stores/settings-store";
import type {
  LanguageCode,
  SrsGrade,
  VocabularyList,
  VocabularyListInput,
  VocabularySentence,
  VocabularyWord,
  VocabularyWordInput,
} from "@/types";

function VocabularyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hydrated = useHydrated();
  const activeLanguage = useSettingsStore((state) => state.activeLanguage);
  const aiSettings = useSettingsStore((state) => state.ai);
  const translationTarget = useSettingsStore(
    (state) => state.translationTarget ?? DEFAULT_TRANSLATION_TARGET
  );
  const {
    lists,
    words,
    sentences,
    loading,
    addList,
    editList,
    removeList,
    addWord,
    addWords,
    editWord,
    removeWord,
    gradeWord,
    addSentences,
    removeSentence,
  } = useVocabulary();

  const [filterLang, setFilterLang] = useState<"all" | LanguageCode>("all");
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [studyQueue, setStudyQueue] = useState<VocabularyWord[] | null>(null);
  const [listDialogOpen, setListDialogOpen] = useState(false);
  const [editingList, setEditingList] = useState<VocabularyList | null>(null);
  const [wordDialogOpen, setWordDialogOpen] = useState(false);
  const [editingWord, setEditingWord] = useState<VocabularyWord | null>(null);
  const [generatingListId, setGeneratingListId] = useState<string | null>(null);
  const [sentenceError, setSentenceError] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importTargetList, setImportTargetList] = useState<VocabularyList | null>(
    null
  );
  const generateControllerRef = useRef<AbortController | null>(null);

  const aiReady = isAIConfigured(aiSettings);
  const translationLabel = useMemo(
    () =>
      TRANSLATION_TARGETS.find((target) => target.code === translationTarget)
        ?.label ?? "English",
    [translationTarget]
  );

  useEffect(() => {
    if (hydrated) setFilterLang(activeLanguage);
  }, [hydrated, activeLanguage]);

  // /vocabulary?list=<id> opens that list directly (e.g. after AI generation)
  const requestedListId = searchParams.get("list");
  useEffect(() => {
    if (!requestedListId || loading) return;
    if (lists.some((list) => list.id === requestedListId)) {
      setSelectedListId(requestedListId);
    }
    router.replace("/vocabulary", { scroll: false });
  }, [requestedListId, loading, lists, router]);

  // Abort an in-flight generation when leaving the open list or the page
  useEffect(() => {
    return () => {
      generateControllerRef.current?.abort();
      generateControllerRef.current = null;
      setGeneratingListId(null);
      setSentenceError(null);
    };
  }, [selectedListId]);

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

  const dueByList = useMemo(() => {
    const map = new Map<string, number>();
    const now = Date.now();
    for (const word of words) {
      if (word.srs.due <= now) {
        map.set(word.listId, (map.get(word.listId) ?? 0) + 1);
      }
    }
    return map;
  }, [words]);

  const filteredLists = useMemo(
    () =>
      filterLang === "all"
        ? lists
        : lists.filter((list) => list.language === filterLang),
    [lists, filterLang]
  );

  const selectedList = selectedListId
    ? lists.find((list) => list.id === selectedListId) ?? null
    : null;
  const selectedWords = selectedListId
    ? (wordsByList.get(selectedListId) ?? [])
        .slice()
        .sort((a, b) => a.term.localeCompare(b.term))
    : [];
  const selectedSentences = selectedListId
    ? sentencesByList.get(selectedListId) ?? []
    : [];

  function startStudy(listId?: string) {
    const now = Date.now();
    const queue = words.filter(
      (word) => (!listId || word.listId === listId) && word.srs.due <= now
    );
    setStudyQueue(queue);
  }

  async function handleListSubmit(input: VocabularyListInput) {
    if (editingList) {
      await editList(editingList.id, input);
      toast.success("List updated");
    } else {
      await addList(input);
      toast.success("List created");
    }
  }

  async function handleWordSubmit(input: VocabularyWordInput) {
    if (editingWord) {
      await editWord(editingWord.id, input);
      toast.success("Word updated");
    } else {
      await addWord(input);
      toast.success("Word added");
    }
  }

  async function handleGrade(word: VocabularyWord, grade: SrsGrade) {
    await gradeWord(word.id, grade);
  }

  async function handleDeleteList(list: VocabularyList) {
    await removeList(list.id);
    if (selectedListId === list.id) setSelectedListId(null);
    toast.success("List deleted");
  }

  async function handleDeleteWord(word: VocabularyWord) {
    await removeWord(word.id);
    toast.success("Word deleted");
  }

  function openImport(target: VocabularyList | null = null) {
    setImportTargetList(target);
    setImportOpen(true);
  }

  /**
   * Save the parsed files: each item becomes a new list or is added to the
   * chosen existing list. Words already in the target list are skipped.
   */
  async function handleImport(items: VocabularyImportValues[]) {
    const termsByList = new Map<string, Set<string>>();
    const termsFor = (listId: string) => {
      let terms = termsByList.get(listId);
      if (!terms) {
        terms = new Set(
          words
            .filter((word) => word.listId === listId)
            .map((word) => word.term.trim().toLowerCase())
        );
        termsByList.set(listId, terms);
      }
      return terms;
    };

    let lastList: VocabularyList | null = null;
    let imported = 0;
    let duplicates = 0;

    for (const item of items) {
      let list = item.listId
        ? lists.find((entry) => entry.id === item.listId) ?? null
        : null;
      if (!list) {
        list = await addList({ name: item.name, language: item.language });
      }
      const existing = termsFor(list.id);
      const fresh = item.words.filter((word) => {
        const key = word.term.trim().toLowerCase();
        if (existing.has(key)) {
          duplicates += 1;
          return false;
        }
        existing.add(key);
        return true;
      });
      if (fresh.length > 0) {
        await addWords(
          fresh.map((word) => ({
            listId: list.id,
            language: list.language,
            term: word.term,
            definition: word.definition,
            phonetics: word.phonetics,
            example: word.example,
            exampleTranslation: word.exampleTranslation,
            notes: word.notes,
            tags: word.tags,
          }))
        );
        imported += fresh.length;
      }
      lastList = list;
    }

    // Make sure imported lists are visible when the filter would hide them
    if (
      filterLang !== "all" &&
      items.some((item) => item.listId === null && item.language !== filterLang)
    ) {
      setFilterLang("all");
    }

    const target = lastList;
    if (imported === 0) {
      toast.info("Nothing new to import — those words are already in the list.");
      return;
    }
    toast.success(`Imported ${imported} ${imported === 1 ? "word" : "words"}`, {
      description:
        duplicates > 0
          ? `${duplicates} duplicate ${
              duplicates === 1 ? "word was" : "words were"
            } skipped.`
          : undefined,
      action: target
        ? { label: "Open list", onClick: () => setSelectedListId(target.id) }
        : undefined,
    });
  }

  async function handleGenerateSentences(list: VocabularyList, count: number) {
    if (generatingListId) return;
    const listWords = (wordsByList.get(list.id) ?? []).slice();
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

  async function handleDeleteSentence(sentence: VocabularySentence) {
    await removeSentence(sentence.id);
    toast.success("Sentence deleted");
  }

  const importDialog = (
    <VocabularyImportDialog
      open={importOpen}
      onOpenChange={setImportOpen}
      defaultLanguage={activeLanguage}
      lists={lists}
      targetList={importTargetList}
      onImport={handleImport}
    />
  );

  if (studyQueue !== null) {
    return (
      <StudySession
        queue={studyQueue}
        onGrade={(word, grade) => {
          void handleGrade(word, grade);
        }}
        onExit={() => setStudyQueue(null)}
      />
    );
  }

  if (selectedList) {
    return (
      <>
        <ListDetailView
          key={selectedList.id}
          list={selectedList}
          words={selectedWords}
          sentences={selectedSentences}
          generatingSentences={generatingListId === selectedList.id}
          sentenceError={sentenceError}
          aiReady={aiReady}
          onBack={() => setSelectedListId(null)}
          onAddWord={() => {
            setEditingWord(null);
            setWordDialogOpen(true);
          }}
          onImportWords={() => openImport(selectedList)}
          onEditWord={(word) => {
            setEditingWord(word);
            setWordDialogOpen(true);
          }}
          onDeleteWord={handleDeleteWord}
          onStudy={() => startStudy(selectedList.id)}
          onGenerateSentences={(count) => {
            void handleGenerateSentences(selectedList, count);
          }}
          onDeleteSentence={(sentence) => {
            void handleDeleteSentence(sentence);
          }}
        />
        <WordForm
          open={wordDialogOpen}
          onOpenChange={setWordDialogOpen}
          word={editingWord}
          listId={selectedList.id}
          language={editingWord?.language ?? selectedList.language}
          onSubmit={handleWordSubmit}
        />
        {importDialog}
      </>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
      <PageHeader
        icon={Bookmark}
        title="Vocabulary"
        description="Organize words into lists and review them with spaced repetition (SM-2)."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => openImport()}>
              <Upload className="h-4 w-4" /> Import
            </Button>
            <Button variant="outline" onClick={() => startStudy()}>
              Study all due
            </Button>
            <Button
              onClick={() => {
                setEditingList(null);
                setListDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> New list
            </Button>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select
          value={filterLang}
          onValueChange={(value) =>
            setFilterLang(value as "all" | LanguageCode)
          }
        >
          <SelectTrigger className="w-[180px]" aria-label="Filter by language">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All languages</SelectItem>
            {LANGUAGES.map((lang) => (
              <SelectItem key={lang.code} value={lang.code}>
                <span aria-hidden className="mr-1">
                  {lang.flag}
                </span>
                {lang.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-52 w-full rounded-xl" />
          ))}
        </div>
      ) : filteredLists.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          {lists.length === 0 ? (
            <>
              <p className="font-medium">No vocabulary lists yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create a list for {getLanguage(activeLanguage).name} and start
                adding words, import your own list from a file — or click words
                while reading to save them here.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button
                  onClick={() => {
                    setEditingList(null);
                    setListDialogOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" /> Create your first list
                </Button>
                <Button variant="outline" onClick={() => openImport()}>
                  <Upload className="h-4 w-4" /> Import a file
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="font-medium">No lists for this language</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Switch the language filter or create a new list.
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredLists.map((list) => (
            <VocabularyListCard
              key={list.id}
              list={list}
              wordCount={(wordsByList.get(list.id) ?? []).length}
              dueCount={dueByList.get(list.id) ?? 0}
              onOpen={(target) => setSelectedListId(target.id)}
              onEdit={(target) => {
                setEditingList(target);
                setListDialogOpen(true);
              }}
              onDelete={handleDeleteList}
              onStudy={(target) => startStudy(target.id)}
            />
          ))}
        </div>
      )}

      <VocabularyListForm
        open={listDialogOpen}
        onOpenChange={setListDialogOpen}
        list={editingList}
        defaultLanguage={activeLanguage}
        onSubmit={handleListSubmit}
      />

      {importDialog}
    </div>
  );
}

export default function VocabularyPage() {
  return (
    <Suspense fallback={<div className="p-6" />}>
      <VocabularyContent />
    </Suspense>
  );
}
