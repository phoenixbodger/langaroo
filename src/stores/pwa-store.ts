"use client";

import { create } from "zustand";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

type InstallOutcome = "accepted" | "dismissed" | "unavailable";

interface PWAState {
  /** True when the browser offers an install prompt */
  canInstall: boolean;
  /** True when running as an installed app */
  isInstalled: boolean;
  promptInstall: () => Promise<InstallOutcome>;
}

// Kept outside the store: the event object is not serializable
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let initialized = false;

export const usePWAStore = create<PWAState>()((set) => ({
  canInstall: false,
  isInstalled: false,
  promptInstall: async () => {
    if (!deferredPrompt) return "unavailable";
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    deferredPrompt = null;
    set({ canInstall: false });
    if (outcome === "accepted") set({ isInstalled: true });
    return outcome;
  },
}));

/** Wire up install prompt + display-mode detection. Safe to call repeatedly. */
export function initPWA(): void {
  if (typeof window === "undefined" || initialized) return;
  initialized = true;

  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true;
  if (standalone) {
    usePWAStore.setState({ isInstalled: true });
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    // Stop the mini-infobar; we trigger the prompt from our own button
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    usePWAStore.setState({ canInstall: true });
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    usePWAStore.setState({ canInstall: false, isInstalled: true });
  });
}
