"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { createId } from "@/lib/utils";

export type SyncTaskKind = "ai-chat" | "ai-comprehension" | "ai-grammar";

/**
 * A request queued while offline. It is replayed (manually or when the
 * connection returns) once the app is online again.
 */
export interface SyncTask {
  id: string;
  kind: SyncTaskKind;
  label: string;
  payload: Record<string, unknown>;
  createdAt: number;
}

interface SyncState {
  online: boolean;
  tasks: SyncTask[];
  setOnline: (online: boolean) => void;
  enqueueTask: (
    kind: SyncTaskKind,
    label: string,
    payload: Record<string, unknown>
  ) => string;
  removeTask: (id: string) => void;
  clearTasks: () => void;
}

export const useSyncStore = create<SyncState>()(
  persist(
    (set) => ({
      online: true,
      tasks: [],
      setOnline: (online) => set({ online }),
      enqueueTask: (kind, label, payload) => {
        const id = createId();
        set((state) => ({
          tasks: [
            ...state.tasks,
            { id, kind, label, payload, createdAt: Date.now() },
          ],
        }));
        return id;
      },
      removeTask: (id) =>
        set((state) => ({ tasks: state.tasks.filter((t) => t.id !== id) })),
      clearTasks: () => set({ tasks: [] }),
    }),
    {
      name: "langaroo-sync",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ tasks: state.tasks }),
    }
  )
);

let initialized = false;

/** Track browser connectivity. Safe to call repeatedly. */
export function initConnectivity(): void {
  if (typeof window === "undefined" || initialized) return;
  initialized = true;

  const update = () => useSyncStore.setState({ online: navigator.onLine });
  update();
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
}
