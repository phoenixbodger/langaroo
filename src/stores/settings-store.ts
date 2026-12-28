"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_AI_SETTINGS, DEFAULT_SETTINGS } from "@/lib/constants";
import { migratePersistedSettings } from "@/lib/settings-migrate";
import type {
  AISettings,
  AppSettings,
  AzureServiceConfig,
  ChineseScript,
  LanguageCode,
  PhoneticsMode,
  TranslationEngine,
  TranslationSourceLanguage,
  TTSEngine,
} from "@/types";

interface SettingsState extends AppSettings {
  setActiveLanguage: (language: LanguageCode) => void;
  setPhoneticsMode: (mode: PhoneticsMode) => void;
  setShowTranslation: (show: boolean) => void;
  setTranslationSource: (source: TranslationSourceLanguage) => void;
  setTranslationTarget: (target: string) => void;
  setTranslationEngine: (engine: TranslationEngine) => void;
  setChineseScript: (script: ChineseScript) => void;
  setTtsRate: (rate: number) => void;
  setTtsPitch: (pitch: number) => void;
  setTtsEngine: (engine: TTSEngine) => void;
  setAzureSpeech: (patch: Partial<AzureServiceConfig>) => void;
  setAzureTranslator: (patch: Partial<AzureServiceConfig>) => void;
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
      setShowTranslation: (showTranslation) => set({ showTranslation }),
      setTranslationSource: (translationSource) => set({ translationSource }),
      setTranslationTarget: (translationTarget) => set({ translationTarget }),
      setTranslationEngine: (translationEngine) => set({ translationEngine }),
      setChineseScript: (chineseScript) => set({ chineseScript }),
      setTtsRate: (ttsRate) => set({ ttsRate }),
      setTtsPitch: (ttsPitch) => set({ ttsPitch }),
      setTtsEngine: (ttsEngine) => set({ ttsEngine }),
      setAzureSpeech: (patch) =>
        set((state) => ({ azureSpeech: { ...state.azureSpeech, ...patch } })),
      setAzureTranslator: (patch) =>
        set((state) => ({
          azureTranslator: { ...state.azureTranslator, ...patch },
        })),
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
      version: 4,
      migrate: (persisted, version) =>
        migratePersistedSettings(persisted, version) as SettingsState,
    }
  )
);
