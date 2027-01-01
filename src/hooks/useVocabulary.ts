"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createSentences,
  createVocabularyList,
  createWord,
  createWords,
  deleteSentence,
  deleteVocabularyList,
  deleteWord,
  listAllSentences,
  listAllWords,
  listVocabularyLists,
  reviewWord,
  updateVocabularyList,
  updateWord,
} from "@/lib/db/vocabulary";
import type {
  SrsGrade,
  VocabularyList,
  VocabularyListInput,
  VocabularySentence,
  VocabularySentenceInput,
  VocabularyWord,
  VocabularyWordInput,
} from "@/types";

/**
 * Keeps all vocabulary lists and words in memory (data is local and small)
 * and exposes CRUD + review helpers that update state immediately.
 */
export function useVocabulary() {
  const [lists, setLists] = useState<VocabularyList[]>([]);
  const [words, setWords] = useState<VocabularyWord[]>([]);
  const [sentences, setSentences] = useState<VocabularySentence[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const [nextLists, nextWords, nextSentences] = await Promise.all([
        listVocabularyLists(),
        listAllWords(),
        listAllSentences(),
      ]);
      setLists(nextLists);
      setWords(nextWords);
      setSentences(nextSentences);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addList = useCallback(
    async (input: VocabularyListInput): Promise<VocabularyList> => {
      const list = await createVocabularyList(input);
      setLists((prev) => [list, ...prev]);
      return list;
    },
    []
  );

  const editList = useCallback(
    async (
      id: string,
      patch: Partial<VocabularyListInput>
    ): Promise<VocabularyList | undefined> => {
      const updated = await updateVocabularyList(id, patch);
      if (updated) {
        setLists((prev) =>
          prev.map((list) => (list.id === updated.id ? updated : list))
        );
      }
      return updated;
    },
    []
  );

  const removeList = useCallback(async (id: string): Promise<void> => {
    await deleteVocabularyList(id);
    setLists((prev) => prev.filter((list) => list.id !== id));
    setWords((prev) => prev.filter((word) => word.listId !== id));
    setSentences((prev) =>
      prev.filter((sentence) => sentence.listId !== id)
    );
  }, []);

  const addWord = useCallback(
    async (input: VocabularyWordInput): Promise<VocabularyWord> => {
      const word = await createWord(input);
      setWords((prev) => [...prev, word]);
      return word;
    },
    []
  );

  const addWords = useCallback(
    async (inputs: VocabularyWordInput[]): Promise<VocabularyWord[]> => {
      const created = await createWords(inputs);
      if (created.length > 0) {
        setWords((prev) => [...prev, ...created]);
      }
      return created;
    },
    []
  );

  const editWord = useCallback(
    async (
      id: string,
      patch: Partial<VocabularyWordInput>
    ): Promise<VocabularyWord | undefined> => {
      const updated = await updateWord(id, patch);
      if (updated) {
        setWords((prev) =>
          prev.map((word) => (word.id === updated.id ? updated : word))
        );
      }
      return updated;
    },
    []
  );

  const removeWord = useCallback(async (id: string): Promise<void> => {
    await deleteWord(id);
    setWords((prev) => prev.filter((word) => word.id !== id));
  }, []);

  const gradeWord = useCallback(
    async (id: string, grade: SrsGrade): Promise<VocabularyWord | undefined> => {
      const updated = await reviewWord(id, grade);
      if (updated) {
        setWords((prev) =>
          prev.map((word) => (word.id === updated.id ? updated : word))
        );
      }
      return updated;
    },
    []
  );

  const addSentences = useCallback(
    async (inputs: VocabularySentenceInput[]): Promise<VocabularySentence[]> => {
      const created = await createSentences(inputs);
      if (created.length > 0) {
        setSentences((prev) => [...prev, ...created]);
      }
      return created;
    },
    []
  );

  const removeSentence = useCallback(async (id: string): Promise<void> => {
    await deleteSentence(id);
    setSentences((prev) => prev.filter((sentence) => sentence.id !== id));
  }, []);

  return {
    lists,
    words,
    sentences,
    loading,
    refresh,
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
  };
}
