"use client";

import { create } from "zustand";

interface ConnectivityState {
  online: boolean;
  setOnline: (online: boolean) => void;
}

/** Tracks browser connectivity for the offline indicator in the footer. */
export const useSyncStore = create<ConnectivityState>()((set) => ({
  online: true,
  setOnline: (online) => set({ online }),
}));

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
