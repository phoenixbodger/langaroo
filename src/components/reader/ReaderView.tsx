"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useChineseScript } from "@/hooks/useChineseScript";
import { useSentencePhonetics } from "@/hooks/useSentencePhonetics";
import { useSentenceTranslation } from "@/hooks/useSentenceTranslation";
import { useTTS } from "@/hooks/useTTS";
import { useHydrated } from "@/hooks/useHydrated";
import {
  azureVoicesForLanguage,
  useAzureVoices,
  useVoices,
  voicesForLanguage,
  type VoiceOption,
} from "@/hooks/useVoices";
import {
  DEFAULT_SETTINGS,
  DEFAULT_TRANSLATION_SOURCE,
  DEFAULT_TRANSLATION_TARGET,
  getLanguage,
  SAMPLE_ARTICLE_ID,
} from "@/lib/constants";
import { createWord } from "@/lib/db/vocabulary";
import { createVocabularyList, listVocabularyLists } from "@/lib/db/vocabulary";
import { buildIdentityRuns } from "@/lib/phonetics";
import { markdownToPlainText, splitSentences } from "@/lib/text";
import { resolveAzureSpeechConfig } from "@/lib/tts/azure";
import { resolveTTSEngine } from "@/lib/tts/engine";
import { useSettingsStore } from "@/stores/settings-store";
import { useSyncStore } from "@/stores/sync-store";
import type {
  Article,
  PhoneticRun,
  VocabularyList,
  VocabularyWordInput,
} from "@/types";
import { GenerateVocabularyDialog } from "@/components/vocabulary/GenerateVocabularyDialog";
import { AddWordDialog } from "./AddWordDialog";
import { ReaderControls } from "./ReaderControls";
import { SentenceView } from "./SentenceView";

export function ReaderView({ article }: { article: Article }) {
  const hydrated = useHydrated();
  const language = getLanguage(article.language);

  const phoneticsMode = useSettingsStore((state) => state.phoneticsMode);
  const setPhoneticsMode = useSettingsStore((state) => state.setPhoneticsMode);
  const ttsRate = useSettingsStore((state) => state.ttsRate);
  const setTtsRate = useSettingsStore((state) => state.setTtsRate);
  const ttsPitch = useSettingsStore((state) => state.ttsPitch);
  const showTranslation = useSettingsStore((state) => state.showTranslation);
  const setShowTranslation = useSettingsStore(
    (state) => state.setShowTranslation
  );
  const translationTarget = useSettingsStore(
    (state) => state.translationTarget ?? DEFAULT_TRANSLATION_TARGET
  );
  const setTranslationTarget = useSettingsStore(
    (state) => state.setTranslationTarget
  );
  const translationSource = useSettingsStore(
    (state) => state.translationSource ?? DEFAULT_TRANSLATION_SOURCE
  );
  const setTranslationSource = useSettingsStore(
    (state) => state.setTranslationSource
  );
  const translationEngineChoice = useSettingsStore(
    (state) => state.translationEngine ?? "auto"
  );
  const voiceURI = useSettingsStore(
    (state) => state.ttsVoiceByLang[article.language]
  );
  const setVoiceForLanguage = useSettingsStore(
    (state) => state.setVoiceForLanguage
  );

  // Simplified/Traditional Chinese (no-op for other languages)
  const {
    script: chineseScript,
    convert: convertScript,
    setChineseScript,
  } = useChineseScript(article.language);

  const rawText = useMemo(
    () => markdownToPlainText(article.content),
    [article.content]
  );
  const text = useMemo(() => convertScript(rawText), [convertScript, rawText]);
  const title = useMemo(
    () => convertScript(article.title),
    [convertScript, article.title]
  );
  const sentences = useMemo(() => splitSentences(text), [text]);

  const { results } = useSentencePhonetics(sentences, article.language);

  const ttsEnginePreference = useSettingsStore(
    (state) => state.ttsEngine ?? "auto"
  );
  const azureSpeechSettings = useSettingsStore(
    (state) => state.azureSpeech ?? DEFAULT_SETTINGS.azureSpeech
  );
  const online = useSyncStore((state) => state.online);
  const azureSpeech = useMemo(
    () => resolveAzureSpeechConfig(azureSpeechSettings),
    [azureSpeechSettings]
  );
  const ttsBackend = resolveTTSEngine({
    preference: ttsEnginePreference,
    azureReady: Boolean(azureSpeech.key && azureSpeech.region),
    online,
    browserSupported:
      typeof window !== "undefined" && "speechSynthesis" in window,
  });

  const browserVoices = useVoices();
  const azureVoices = useAzureVoices(azureSpeechSettings, ttsBackend === "azure");
  const languageVoices = useMemo<VoiceOption[]>(() => {
    if (ttsBackend === "azure") {
      return azureVoicesForLanguage(azureVoices, language.ttsLang).map(
        (voice) => ({
          id: voice.ShortName,
          name: voice.DisplayName,
          lang: voice.Locale,
        })
      );
    }
    return voicesForLanguage(browserVoices, language.ttsLang).map((voice) => ({
      id: voice.voiceURI,
      name: voice.name,
      lang: voice.lang,
    }));
  }, [ttsBackend, azureVoices, browserVoices, language.ttsLang]);

  const tts = useTTS({
    lang: language.ttsLang,
    rate: ttsRate,
    pitch: ttsPitch,
    voiceURI,
    backend: ttsBackend,
    azure: azureSpeech,
    onBackendError: (message) => toast.error(message),
  });

  // With Azure Speech the picker lists Azure voices, so a saved browser voice
  // is shown as "Default voice" instead of a stale selection.
  const selectedVoiceId = useMemo(() => {
    if (!voiceURI) return undefined;
    if (ttsBackend !== "azure") return voiceURI;
    return languageVoices.some((voice) => voice.id === voiceURI)
      ? voiceURI
      : undefined;
  }, [voiceURI, ttsBackend, languageVoices]);

  // Word runs without phonetics — used until phonetics are ready
  const fallbackRuns = useMemo(
    () =>
      sentences.map(
        (sentence) => buildIdentityRuns(article.language, sentence).runs
      ),
    [sentences, article.language]
  );
  const runsPerSentence = results
    ? results.map((result) => result.runs)
    : fallbackRuns;

  // Keep the sentence being spoken in view
  const sentenceRefs = useRef<Array<HTMLParagraphElement | null>>([]);
  useEffect(() => {
    const index = tts.currentIndex;
    if (index === null) return;
    sentenceRefs.current[index]?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [tts.currentIndex]);

  // Guard: use persisted preferences only after hydration
  const mode = hydrated ? phoneticsMode : "off";

  // Translation: the manual translation on the article takes precedence over
  // AI translation. The manual text is shown sentence by sentence when it
  // splits into the same number of sentences as the article; otherwise it is
  // shown as a single block below the toolbar.
  const translationVisible = hydrated && showTranslation;
  const manualTranslation = article.translation?.trim() ?? "";
  const manualSentences = useMemo(
    () => (manualTranslation ? splitSentences(manualTranslation) : []),
    [manualTranslation]
  );
  const manualAligned =
    manualTranslation.length > 0 &&
    manualSentences.length === sentences.length;
  const translationRequested =
    translationVisible && manualTranslation.length === 0;
  const sourceLanguage =
    translationSource === "auto" ? article.language : translationSource;

  const {
    translations: aiTranslations,
    loading: translationLoading,
    error: translationError,
    retry: retryTranslation,
    engine: translationEngineUsed,
    downloadProgress: translationDownloadProgress,
    noEngine,
  } = useSentenceTranslation({
    sentences,
    language: sourceLanguage,
    target: translationTarget,
    enabled: translationRequested,
  });

  const noTranslationEngine = translationRequested && noEngine;

  function translationFor(index: number): string | undefined {
    if (!translationVisible) return undefined;
    if (manualTranslation) {
      return manualAligned ? manualSentences[index] : undefined;
    }
    return aiTranslations?.[index];
  }

  const canEditArticle = article.id !== SAMPLE_ARTICLE_ID;

  // Click-a-word vocabulary saving
  const [vocabLists, setVocabLists] = useState<VocabularyList[]>([]);
  const [vocabOpen, setVocabOpen] = useState(false);
  const [pendingWord, setPendingWord] = useState<{
    term: string;
    phonetic: string;
    sentence: string;
  } | null>(null);

  const pendingWordSentences = useMemo(
    () => (pendingWord ? [pendingWord.term] : []),
    [pendingWord]
  );
  const { translations: pendingWordTranslations } = useSentenceTranslation({
    sentences: pendingWordSentences,
    language: sourceLanguage,
    target: translationTarget,
    enabled: pendingWord !== null,
  });
  const pendingDefinition = pendingWordTranslations?.[0];

  useEffect(() => {
    let cancelled = false;
    listVocabularyLists(article.language)
      .then((result) => {
        if (!cancelled) setVocabLists(result);
      })
      .catch((error) => console.error("Failed to load lists", error));
    return () => {
      cancelled = true;
    };
  }, [article.language]);

  function handleWordClick(run: PhoneticRun, sentence: string) {
    setPendingWord({ term: run.text, phonetic: run.phonetic, sentence });
  }

  async function handleCreateList(name: string): Promise<VocabularyList | undefined> {
    const list = await createVocabularyList({
      name,
      language: article.language,
    });
    setVocabLists((prev) => [list, ...prev]);
    return list;
  }

  async function handleSaveWord(input: VocabularyWordInput) {
    await createWord(input);
    toast.success(`Saved “${input.term}” to vocabulary`);
  }

  const handlePlayPause = () => {
    if (tts.status === "speaking") tts.pause();
    else if (tts.status === "paused") tts.resume();
    else tts.speak(sentences, 0);
  };

  const handlePlayAll = () => tts.speak(sentences, 0);

  const handlePrev = () => {
    const current = tts.currentIndex ?? 1;
    tts.speak(sentences, Math.max(0, current - 1));
  };

  const handleNext = () => {
    const current = tts.currentIndex ?? -1;
    tts.speak(sentences, Math.min(sentences.length - 1, current + 1));
  };

  return (
    <div className="mx-auto w-full max-w-4xl p-4 sm:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/reader">
            <ChevronLeft className="h-4 w-4" /> All articles
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setVocabOpen(true)}
            aria-label={`Generate vocabulary from ${article.title}`}
          >
            <Sparkles className="h-4 w-4" /> Generate vocabulary
          </Button>
          <Badge variant="secondary">
            <span aria-hidden className="mr-1">
              {language.flag}
            </span>
            {language.nativeName}
          </Badge>
        </div>
      </div>

      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {sentences.length} {sentences.length === 1 ? "sentence" : "sentences"}{" "}
        · phonetics: {language.phoneticsLabel}
      </p>

      <ReaderControls
        status={tts.status}
        rate={ttsRate}
        onRateChange={setTtsRate}
        voices={languageVoices}
        voiceURI={selectedVoiceId}
        onVoiceChange={(uri) =>
          setVoiceForLanguage(article.language, uri ?? undefined)
        }
        onPlayPause={handlePlayPause}
        onPlayAll={handlePlayAll}
        onStop={tts.stop}
        onPrev={handlePrev}
        onNext={handleNext}
        disabled={!tts.supported}
        phoneticsMode={mode}
        onPhoneticsModeChange={setPhoneticsMode}
        translationEnabled={translationVisible}
        onTranslationChange={setShowTranslation}
        translationSourceLanguage={translationSource}
        onTranslationSourceChange={setTranslationSource}
        translationTarget={translationTarget}
        onTranslationTargetChange={setTranslationTarget}
        translationLoading={translationLoading}
        chineseScript={article.language === "zh" ? chineseScript : undefined}
        onChineseScriptChange={
          article.language === "zh" ? setChineseScript : undefined
        }
      />

      {!tts.supported && hydrated && (
        <p className="mt-3 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
          {ttsEnginePreference === "azure"
            ? "Azure Speech is not available right now (check the key and region in Settings, or go online). You can still read the text with phonetics below."
            : "Speech synthesis is not available in this browser. You can still read the text with phonetics below."}
        </p>
      )}

      {translationVisible && translationError && (
        <p
          role="alert"
          className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-destructive/50 p-3 text-sm text-destructive"
        >
          {translationError}
          <Button variant="outline" size="sm" onClick={retryTranslation}>
            Retry
          </Button>
        </p>
      )}

      {translationVisible &&
        translationLoading &&
        translationDownloadProgress === null && (
          <p className="mt-3 text-sm text-muted-foreground">Translating…</p>
        )}

      {translationVisible &&
        translationLoading &&
        translationDownloadProgress !== null && (
          <p className="mt-3 text-sm text-muted-foreground">
            Downloading offline translation model…{" "}
            {Math.round(translationDownloadProgress * 100)}%
          </p>
        )}

      {translationVisible &&
        !manualTranslation &&
        !translationLoading &&
        translationEngineUsed && (
          <p className="mt-2 text-xs text-muted-foreground">
            {translationEngineUsed === "on-device"
              ? "On-device translation"
              : translationEngineUsed === "azure"
                ? "Azure Translator"
                : "AI translation"}
          </p>
        )}

      {noTranslationEngine && (
        <p className="mt-3 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
          {translationEngineChoice === "on-device"
            ? "On-device translation is not supported in this browser."
            : translationEngineChoice === "azure"
              ? "Azure Translator is not configured or you are offline."
              : translationEngineChoice === "auto"
                ? "No translation engine is available: add Azure Translator or an AI provider, or use a browser with on-device translation."
                : "AI translation is not configured."}{" "}
          <Link href="/settings" className="underline">
            Open Settings
          </Link>{" "}
          {translationEngineChoice === "on-device"
            ? "to choose another engine or add a translation provider"
            : "to add a translation provider"}
          {canEditArticle ? (
            <>
              {" "}
              or{" "}
              <Link href={`/articles?edit=${article.id}`} className="underline">
                edit this article
              </Link>{" "}
              to add a manual translation.
            </>
          ) : (
            "."
          )}
        </p>
      )}

      {translationVisible && manualTranslation && (
        <p className="mt-3 text-sm text-muted-foreground">
          Showing the manual translation.
          {canEditArticle && (
            <>
              {" "}
              <Link href={`/articles?edit=${article.id}`} className="underline">
                Edit translation
              </Link>
            </>
          )}
        </p>
      )}

      {translationVisible && manualTranslation && !manualAligned && (
        <div className="mt-6 rounded-lg border bg-muted/40 p-4">
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Translation
          </p>
          <p dir="auto" className="whitespace-pre-wrap text-sm leading-relaxed">
            {manualTranslation}
          </p>
        </div>
      )}

      <div
        className="reader-text mt-6 flex flex-col gap-1 pb-24"
        dir={language.rtl ? "rtl" : "ltr"}
        lang={
          chineseScript === "traditional"
            ? "zh-Hant"
            : chineseScript === "simplified"
              ? "zh-Hans"
              : language.code
        }
      >
        {sentences.map((sentence, index) => {
          const highlight = tts.highlight;
          const activeRange =
            highlight && highlight.sentenceIndex === index
              ? { start: highlight.charStart, end: highlight.charEnd }
              : null;
          return (
            <SentenceView
              key={`${index}-${sentence.slice(0, 24)}`}
              ref={(element) => {
                sentenceRefs.current[index] = element;
              }}
              sentence={sentence}
              language={sourceLanguage}
              translation={translationFor(index)}
              runs={runsPerSentence[index] ?? fallbackRuns[index] ?? []}
              mode={mode}
              isSpeaking={
                tts.currentIndex === index && tts.status !== "idle"
              }
              activeRange={activeRange}
              sentenceIndex={index}
              onPlayFrom={() => tts.speak(sentences, index)}
              onWordClick={(run) => handleWordClick(run, sentence)}
            />
          );
        })}
      </div>

      <AddWordDialog
        open={pendingWord !== null}
        onOpenChange={(open) => {
          if (!open) setPendingWord(null);
        }}
        language={article.language}
        initialTerm={pendingWord?.term ?? ""}
        initialPhonetic={pendingWord?.phonetic}
        initialDefinition={pendingDefinition}
        initialExample={pendingWord?.sentence}
        lists={vocabLists}
        onSubmit={handleSaveWord}
        onCreateList={handleCreateList}
      />

      <GenerateVocabularyDialog
        open={vocabOpen}
        onOpenChange={setVocabOpen}
        article={article}
        onCreated={({ list }) =>
          setVocabLists((prev) =>
            prev.some((item) => item.id === list.id) ? prev : [list, ...prev]
          )
        }
      />
    </div>
  );
}
