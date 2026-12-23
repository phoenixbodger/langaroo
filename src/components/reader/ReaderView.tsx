"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSentencePhonetics } from "@/hooks/useSentencePhonetics";
import { useTTS } from "@/hooks/useTTS";
import { useHydrated } from "@/hooks/useHydrated";
import { useVoices, voicesForLanguage } from "@/hooks/useVoices";
import { getLanguage } from "@/lib/constants";
import { createWord } from "@/lib/db/vocabulary";
import { createVocabularyList, listVocabularyLists } from "@/lib/db/vocabulary";
import { buildIdentityRuns } from "@/lib/phonetics";
import { markdownToPlainText, splitSentences } from "@/lib/text";
import { useSettingsStore } from "@/stores/settings-store";
import type {
  Article,
  PhoneticRun,
  VocabularyList,
  VocabularyWordInput,
} from "@/types";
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
  const voiceURI = useSettingsStore(
    (state) => state.ttsVoiceByLang[article.language]
  );
  const setVoiceForLanguage = useSettingsStore(
    (state) => state.setVoiceForLanguage
  );

  const text = useMemo(
    () => markdownToPlainText(article.content),
    [article.content]
  );
  const sentences = useMemo(() => splitSentences(text), [text]);

  const { results } = useSentencePhonetics(sentences, article.language);

  const voices = useVoices();
  const languageVoices = useMemo(
    () => voicesForLanguage(voices, language.ttsLang),
    [voices, language.ttsLang]
  );

  const tts = useTTS({
    lang: language.ttsLang,
    rate: ttsRate,
    pitch: ttsPitch,
    voiceURI,
  });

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

  // Click-a-word vocabulary saving
  const [vocabLists, setVocabLists] = useState<VocabularyList[]>([]);
  const [pendingWord, setPendingWord] = useState<{
    term: string;
    phonetic: string;
    sentence: string;
  } | null>(null);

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
      <div className="mb-3 flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/reader">
            <ChevronLeft className="h-4 w-4" /> All articles
          </Link>
        </Button>
        <Badge variant="secondary">
          <span aria-hidden className="mr-1">
            {language.flag}
          </span>
          {language.nativeName}
        </Badge>
      </div>

      <h1 className="text-2xl font-bold tracking-tight">{article.title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {sentences.length} {sentences.length === 1 ? "sentence" : "sentences"}{" "}
        · phonetics: {language.phoneticsLabel}
      </p>

      <ReaderControls
        status={tts.status}
        rate={ttsRate}
        onRateChange={setTtsRate}
        voices={languageVoices}
        voiceURI={voiceURI}
        onVoiceChange={(uri) =>
          setVoiceForLanguage(article.language, uri ?? undefined)
        }
        onPlayPause={handlePlayPause}
        onStop={tts.stop}
        onPrev={handlePrev}
        onNext={handleNext}
        phoneticsMode={mode}
        onPhoneticsModeChange={setPhoneticsMode}
      />

      {!tts.supported && hydrated && (
        <p className="mt-3 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
          Speech synthesis is not available in this browser. You can still
          read the text with phonetics below.
        </p>
      )}

      <div
        className="reader-text mt-6 flex flex-col gap-1 pb-24"
        dir={language.rtl ? "rtl" : "ltr"}
        lang={language.code}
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
        initialExample={pendingWord?.sentence}
        lists={vocabLists}
        onSubmit={handleSaveWord}
        onCreateList={handleCreateList}
      />
    </div>
  );
}
