"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bookmark, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ListDetailView } from "@/components/vocabulary/ListDetailView";
import { StudySession } from "@/components/vocabulary/StudySession";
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
import { getLanguage, LANGUAGES } from "@/lib/constants";
import { useSettingsStore } from "@/stores/settings-store";
import type {
  LanguageCode,
  SrsGrade,
  VocabularyList,
  VocabularyListInput,
  VocabularyWord,
  VocabularyWordInput,
} from "@/types";

function VocabularyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hydrated = useHydrated();
  const activeLanguage = useSettingsStore((state) => state.activeLanguage);
  const {
    lists,
    words,
    loading,
    addList,
    editList,
    removeList,
    addWord,
    editWord,
    removeWord,
    gradeWord,
  } = useVocabulary();

  const [filterLang, setFilterLang] = useState<"all" | LanguageCode>("all");
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [studyQueue, setStudyQueue] = useState<VocabularyWord[] | null>(null);
  const [listDialogOpen, setListDialogOpen] = useState(false);
  const [editingList, setEditingList] = useState<VocabularyList | null>(null);
  const [wordDialogOpen, setWordDialogOpen] = useState(false);
  const [editingWord, setEditingWord] = useState<VocabularyWord | null>(null);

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

  const wordsByList = useMemo(() => {
    const map = new Map<string, VocabularyWord[]>();
    for (const word of words) {
      const bucket = map.get(word.listId);
      if (bucket) bucket.push(word);
      else map.set(word.listId, [word]);
    }
    return map;
  }, [words]);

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
          list={selectedList}
          words={selectedWords}
          onBack={() => setSelectedListId(null)}
          onAddWord={() => {
            setEditingWord(null);
            setWordDialogOpen(true);
          }}
          onEditWord={(word) => {
            setEditingWord(word);
            setWordDialogOpen(true);
          }}
          onDeleteWord={handleDeleteWord}
          onStudy={() => startStudy(selectedList.id)}
        />
        <WordForm
          open={wordDialogOpen}
          onOpenChange={setWordDialogOpen}
          word={editingWord}
          listId={selectedList.id}
          language={editingWord?.language ?? selectedList.language}
          onSubmit={handleWordSubmit}
        />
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
          <div className="flex gap-2">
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
                adding words — or click words while reading to save them here.
              </p>
              <Button
                className="mt-4"
                onClick={() => {
                  setEditingList(null);
                  setListDialogOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Create your first list
              </Button>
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
