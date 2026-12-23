"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createReference,
  deleteReference,
  listReferences,
  updateReference,
} from "@/lib/db/references";
import { BUILT_IN_REFERENCES } from "@/lib/references/builtin";
import type { Reference, ReferenceInput } from "@/types";

/**
 * Combines static built-in references with the user's own notes from
 * IndexedDB. Only user references can be edited or deleted.
 */
export function useReferences() {
  const [userRefs, setUserRefs] = useState<Reference[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const stored = await listReferences();
      setUserRefs(stored.filter((ref) => !ref.isBuiltIn));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addReference = useCallback(
    async (input: ReferenceInput): Promise<Reference> => {
      const reference = await createReference(input, false);
      setUserRefs((prev) => [reference, ...prev]);
      return reference;
    },
    []
  );

  const editReference = useCallback(
    async (
      id: string,
      patch: Partial<ReferenceInput>
    ): Promise<Reference | undefined> => {
      const updated = await updateReference(id, patch);
      if (updated) {
        setUserRefs((prev) =>
          prev.map((ref) => (ref.id === updated.id ? updated : ref))
        );
      }
      return updated;
    },
    []
  );

  const removeReference = useCallback(async (id: string): Promise<void> => {
    await deleteReference(id);
    setUserRefs((prev) => prev.filter((ref) => ref.id !== id));
  }, []);

  return {
    builtInRefs: BUILT_IN_REFERENCES,
    userRefs,
    loading,
    refresh,
    addReference,
    editReference,
    removeReference,
  };
}
