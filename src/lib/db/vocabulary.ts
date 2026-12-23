import { db } from "./index";
import type {
  LanguageCode,
  SrsGrade,
  VocabularyList,
  VocabularyListInput,
  VocabularyWord,
  VocabularyWordInput,
} from "@/types";
import { createId } from "@/lib/utils";
import { initialSrsData, scheduleNextReview } from "@/lib/srs";

/* ------------------------------- Lists -------------------------------- */

export async function listVocabularyLists(
  language?: LanguageCode
): Promise<VocabularyList[]> {
  const all = language
    ? await db.vocabularyLists.where("language").equals(language).toArray()
    : await db.vocabularyLists.toArray();
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getVocabularyList(
  id: string
): Promise<VocabularyList | undefined> {
  return db.vocabularyLists.get(id);
}

export async function createVocabularyList(
  input: VocabularyListInput
): Promise<VocabularyList> {
  const now = Date.now();
  const list: VocabularyList = {
    ...input,
    id: createId(),
    createdAt: now,
    updatedAt: now,
  };
  await db.vocabularyLists.add(list);
  return list;
}

export async function updateVocabularyList(
  id: string,
  patch: Partial<VocabularyListInput>
): Promise<VocabularyList | undefined> {
  const existing = await db.vocabularyLists.get(id);
  if (!existing) return undefined;
  const updated: VocabularyList = {
    ...existing,
    ...patch,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: Date.now(),
  };
  await db.vocabularyLists.put(updated);
  return updated;
}

export async function deleteVocabularyList(id: string): Promise<void> {
  await db.transaction(
    "rw",
    db.vocabularyLists,
    db.vocabularyWords,
    async () => {
      await db.vocabularyWords.where("listId").equals(id).delete();
      await db.vocabularyLists.delete(id);
    }
  );
}

/* ------------------------------- Words -------------------------------- */

export async function listWords(listId: string): Promise<VocabularyWord[]> {
  const words = await db.vocabularyWords
    .where("listId")
    .equals(listId)
    .toArray();
  return words.sort((a, b) => a.term.localeCompare(b.term));
}

export async function listAllWords(
  language?: LanguageCode
): Promise<VocabularyWord[]> {
  if (language) {
    return db.vocabularyWords.where("language").equals(language).toArray();
  }
  return db.vocabularyWords.toArray();
}

export async function getWord(
  id: string
): Promise<VocabularyWord | undefined> {
  return db.vocabularyWords.get(id);
}

export async function createWord(
  input: VocabularyWordInput
): Promise<VocabularyWord> {
  const now = Date.now();
  const word: VocabularyWord = {
    ...input,
    id: createId(),
    srs: { ...initialSrsData(), ...input.srs },
    createdAt: now,
    updatedAt: now,
  };
  await db.vocabularyWords.add(word);
  await touchList(word.listId);
  return word;
}

export async function updateWord(
  id: string,
  patch: Partial<VocabularyWordInput>
): Promise<VocabularyWord | undefined> {
  const existing = await db.vocabularyWords.get(id);
  if (!existing) return undefined;
  const updated: VocabularyWord = {
    ...existing,
    ...patch,
    id: existing.id,
    createdAt: existing.createdAt,
    srs: patch.srs ? { ...existing.srs, ...patch.srs } : existing.srs,
    updatedAt: Date.now(),
  };
  await db.vocabularyWords.put(updated);
  return updated;
}

export async function deleteWord(id: string): Promise<void> {
  const word = await db.vocabularyWords.get(id);
  await db.vocabularyWords.delete(id);
  if (word) await touchList(word.listId);
}

/** Review a word with a grade and persist the new SM-2 state */
export async function reviewWord(
  id: string,
  grade: SrsGrade
): Promise<VocabularyWord | undefined> {
  const existing = await db.vocabularyWords.get(id);
  if (!existing) return undefined;
  const updated: VocabularyWord = {
    ...existing,
    srs: scheduleNextReview(existing.srs, grade),
    updatedAt: Date.now(),
  };
  await db.vocabularyWords.put(updated);
  return updated;
}

/** Words that are due for review now, scoped to a list or language */
export async function listDueWords(options?: {
  listId?: string;
  language?: LanguageCode;
}): Promise<VocabularyWord[]> {
  let words = options?.listId
    ? await db.vocabularyWords.where("listId").equals(options.listId).toArray()
    : await listAllWords(options?.language);
  const now = Date.now();
  words = words.filter((word) => word.srs.due <= now);
  return words.sort((a, b) => a.srs.due - b.srs.due);
}

export async function countDueWords(language?: LanguageCode): Promise<number> {
  const words = await listAllWords(language);
  const now = Date.now();
  return words.filter((word) => word.srs.due <= now).length;
}

export async function countWords(language?: LanguageCode): Promise<number> {
  if (language) {
    return db.vocabularyWords.where("language").equals(language).count();
  }
  return db.vocabularyWords.count();
}

async function touchList(listId: string): Promise<void> {
  const list = await db.vocabularyLists.get(listId);
  if (!list) return;
  await db.vocabularyLists.put({ ...list, updatedAt: Date.now() });
}
