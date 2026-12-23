import { db } from "./index";
import type {
  LanguageCode,
  Reference,
  ReferenceInput,
} from "@/types";
import { createId } from "@/lib/utils";

export async function listReferences(
  language?: LanguageCode | "all"
): Promise<Reference[]> {
  let all: Reference[];
  if (language && language !== "all") {
    const forLanguage = await db.references
      .where("language")
      .equals(language)
      .toArray();
    const general = await db.references.where("language").equals("all").toArray();
    all = [...forLanguage, ...general];
  } else {
    all = await db.references.toArray();
  }
  return all.sort((a, b) => a.title.localeCompare(b.title));
}

export async function getReference(
  id: string
): Promise<Reference | undefined> {
  return db.references.get(id);
}

export async function createReference(
  input: ReferenceInput,
  isBuiltIn = false
): Promise<Reference> {
  const now = Date.now();
  const reference: Reference = {
    ...input,
    id: createId(),
    isBuiltIn,
    createdAt: now,
    updatedAt: now,
  };
  await db.references.add(reference);
  return reference;
}

export async function updateReference(
  id: string,
  patch: Partial<ReferenceInput>
): Promise<Reference | undefined> {
  const existing = await db.references.get(id);
  if (!existing) return undefined;
  const updated: Reference = {
    ...existing,
    ...patch,
    id: existing.id,
    isBuiltIn: existing.isBuiltIn,
    createdAt: existing.createdAt,
    updatedAt: Date.now(),
  };
  await db.references.put(updated);
  return updated;
}

export async function deleteReference(id: string): Promise<void> {
  await db.references.delete(id);
}

export async function countReferences(
  language?: LanguageCode | "all"
): Promise<number> {
  const refs = await listReferences(language);
  return refs.length;
}
