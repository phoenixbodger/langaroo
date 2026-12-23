"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_AI_SETTINGS, DEFAULT_SETTINGS } from "@/lib/constants";
import type {
  AISettings,
  AppSettings,
  LanguageCode,
  PhoneticsMode,
} from "@/types";

interface SettingsState extends AppSettings {
  setActiveLanguage: (language: LanguageCode) => void;
  setPhoneticsMode: (mode: PhoneticsMode) => void;
  setTtsRate: (rate: number) => void;
  setTtsPitch: (pitch: number) => void;
  setVoiceForLanguage: (
    language: LanguageCode,
    voiceURI: string | undefined
  ) => void;
  setAISettings: (patch: Partial<AISettings>) => void;
  resetSettings: () => void;
}

/**
 * User preferences persisted to localStorage (never leaves the device).
 * Theme itself is owned by next-themes; everything else lives here.
 */
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      setActiveLanguage: (activeLanguage) => set({ activeLanguage }),
      setPhoneticsMode: (phoneticsMode) => set({ phoneticsMode }),
      setTtsRate: (ttsRate) => set({ ttsRate }),
      setTtsPitch: (ttsPitch) => set({ ttsPitch }),
      setVoiceForLanguage: (language, voiceURI) =>
        set((state) => ({
          ttsVoiceByLang: { ...state.ttsVoiceByLang, [language]: voiceURI },
        })),
      setAISettings: (patch) =>
        set((state) => ({ ai: { ...state.ai, ...patch } })),
      resetSettings: () =>
        set({ ...DEFAULT_SETTINGS, ai: { ...DEFAULT_AI_SETTINGS } }),
    }),
    {
      name: "langaroo-settings",
      version: 1,
    }
  )
);
