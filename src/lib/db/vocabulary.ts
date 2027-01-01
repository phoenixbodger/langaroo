import { db } from "./index";
import type {
  LanguageCode,
  SrsGrade,
  VocabularyList,
  VocabularyListInput,
  VocabularySentence,
  VocabularySentenceInput,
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
    db.vocabularySentences,
    async () => {
      await db.vocabularyWords.where("listId").equals(id).delete();
      await db.vocabularySentences.where("listId").equals(id).delete();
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

/**
 * Save a batch of words (e.g. an imported list). Records in the same batch get
 * increasing timestamps so they keep the order they were imported in.
 */
export async function createWords(
  inputs: VocabularyWordInput[]
): Promise<VocabularyWord[]> {
  const now = Date.now();
  const records: VocabularyWord[] = inputs.map((input, index) => ({
    ...input,
    id: createId(),
    srs: { ...initialSrsData(), ...input.srs },
    createdAt: now + index,
    updatedAt: now + index,
  }));
  if (records.length === 0) return [];
  await db.transaction("rw", db.vocabularyWords, db.vocabularyLists, async () => {
    await db.vocabularyWords.bulkAdd(records);
    const listIds = new Set(records.map((record) => record.listId));
    for (const listId of listIds) {
      await touchList(listId);
    }
  });
  return records;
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

/* ----------------------------- Sentences ------------------------------- */

export async function listSentences(
  listId: string
): Promise<VocabularySentence[]> {
  const sentences = await db.vocabularySentences
    .where("listId")
    .equals(listId)
    .toArray();
  return sentences.sort((a, b) => a.createdAt - b.createdAt);
}

export async function listAllSentences(): Promise<VocabularySentence[]> {
  return db.vocabularySentences.toArray();
}

/**
 * Save a batch of generated sentences. Records in the same batch get
 * increasing timestamps so they keep the order the AI returned them in.
 */
export async function createSentences(
  inputs: VocabularySentenceInput[]
): Promise<VocabularySentence[]> {
  const now = Date.now();
  const records: VocabularySentence[] = inputs.map((input, index) => ({
    ...input,
    id: createId(),
    createdAt: now + index,
    updatedAt: now + index,
  }));
  if (records.length === 0) return [];
  await db.vocabularySentences.bulkAdd(records);
  return records;
}

export async function deleteSentence(id: string): Promise<void> {
  await db.vocabularySentences.delete(id);
}

async function touchList(listId: string): Promise<void> {
  const list = await db.vocabularyLists.get(listId);
  if (!list) return;
  await db.vocabularyLists.put({ ...list, updatedAt: Date.now() });
}
