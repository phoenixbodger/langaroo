"use client";

import {
  Languages,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import type { TTSStatus } from "@/hooks/useTTS";
import type { VoiceOption } from "@/hooks/useVoices";
import {
  CHINESE_SCRIPTS,
  TRANSLATION_SOURCES,
  TRANSLATION_TARGETS,
} from "@/lib/constants";
import type {
  ChineseScript,
  PhoneticsMode,
  TranslationSourceLanguage,
} from "@/types";

const DEFAULT_VOICE = "__default__";

interface ReaderControlsProps {
  status: TTSStatus;
  rate: number;
  onRateChange: (rate: number) => void;
  voices: VoiceOption[];
  voiceURI: string | undefined;
  onVoiceChange: (voiceURI: string | undefined) => void;
  /** Play the whole article from the start, or pause/resume the current playback */
  onPlayPause: () => void;
  /** Restart the whole article from the first sentence while speaking or paused */
  onPlayAll: () => void;
  onStop: () => void;
  onPrev: () => void;
  onNext: () => void;
  /** True when no speech backend is available */
  disabled?: boolean;
  phoneticsMode: PhoneticsMode;
  onPhoneticsModeChange: (mode: PhoneticsMode) => void;
  translationEnabled: boolean;
  onTranslationChange: (enabled: boolean) => void;
  translationSourceLanguage: TranslationSourceLanguage;
  onTranslationSourceChange: (source: TranslationSourceLanguage) => void;
  translationTarget: string;
  onTranslationTargetChange: (target: string) => void;
  translationLoading: boolean;
  /** Only passed for Chinese articles; shows the script selector */
  chineseScript?: ChineseScript;
  onChineseScriptChange?: (script: ChineseScript) => void;
}

export function ReaderControls({
  status,
  rate,
  onRateChange,
  voices,
  voiceURI,
  onVoiceChange,
  onPlayPause,
  onPlayAll,
  onStop,
  onPrev,
  onNext,
  disabled = false,
  phoneticsMode,
  onPhoneticsModeChange,
  translationEnabled,
  onTranslationChange,
  translationSourceLanguage,
  onTranslationSourceChange,
  translationTarget,
  onTranslationTargetChange,
  translationLoading,
  chineseScript,
  onChineseScriptChange,
}: ReaderControlsProps) {
  const playing = status === "speaking";
  const paused = status === "paused";

  return (
    <div className="sticky top-14 z-30 mt-4 rounded-lg border bg-background/95 p-3 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="default"
          onClick={onPlayPause}
          disabled={disabled}
          aria-label={
            playing
              ? "Pause"
              : paused
                ? "Resume from this sentence"
                : "Play article from the beginning"
          }
          title={
            playing
              ? "Pause"
              : paused
                ? "Resume from this sentence"
                : "Read the whole article from the beginning"
          }
        >
          {playing ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {playing ? "Pause" : paused ? "Resume" : "Play article"}
        </Button>
        <Button
          size="icon"
          variant="outline"
          onClick={onStop}
          disabled={disabled || status === "idle"}
          aria-label="Stop"
          title="Stop"
        >
          <Square className="h-4 w-4" />
        </Button>
        {status !== "idle" && (
          <Button
            size="default"
            variant="outline"
            onClick={onPlayAll}
            disabled={disabled}
            aria-label="Restart the whole article"
            title="Read the whole article from the beginning"
          >
            <RotateCcw className="h-4 w-4" />
            Restart
          </Button>
        )}
        <Button
          size="icon"
          variant="ghost"
          onClick={onPrev}
          disabled={disabled}
          aria-label="Previous sentence"
          title="Previous sentence"
        >
          <SkipBack className="h-4 w-4" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          onClick={onNext}
          disabled={disabled}
          aria-label="Next sentence"
          title="Next sentence"
        >
          <SkipForward className="h-4 w-4" />
        </Button>

        <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden />

        {/* Speed */}
        <div className="flex min-w-[150px] flex-1 items-center gap-2">
          <Volume2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <Slider
            value={[rate]}
            min={0.5}
            max={1.75}
            step={0.05}
            onValueChange={(values) => onRateChange(values[0] ?? 1)}
            aria-label="Speech rate"
            className="w-24"
          />
          <span className="w-10 shrink-0 text-xs tabular-nums text-muted-foreground">
            {rate.toFixed(2)}×
          </span>
        </div>

        {/* Voice */}
        <Select
          value={voiceURI ?? DEFAULT_VOICE}
          onValueChange={(value) =>
            onVoiceChange(value === DEFAULT_VOICE ? undefined : value)
          }
        >
          <SelectTrigger
            className="w-[170px]"
            aria-label="Voice"
            disabled={voices.length === 0}
          >
            <SelectValue placeholder="Default voice" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={DEFAULT_VOICE}>Default voice</SelectItem>
            {voices.map((voice) => (
              <SelectItem key={voice.id} value={voice.id}>
                {voice.name} ({voice.lang})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Phonetics mode */}
        <Select
          value={phoneticsMode}
          onValueChange={(value) =>
            onPhoneticsModeChange(value as PhoneticsMode)
          }
        >
          <SelectTrigger className="w-[140px]" aria-label="Phonetics mode">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="off">Phonetics off</SelectItem>
            <SelectItem value="inline">Phonetic text</SelectItem>
            <SelectItem value="ruby">Ruby text</SelectItem>
          </SelectContent>
        </Select>

        {/* Chinese script (Simplified / Traditional) */}
        {chineseScript && onChineseScriptChange && (
          <Select
            value={chineseScript}
            onValueChange={(value) =>
              onChineseScriptChange(value as ChineseScript)
            }
          >
            <SelectTrigger
              className="w-[160px]"
              aria-label="Chinese script"
              title="Chinese script"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CHINESE_SCRIPTS.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden />

        {/* Translation */}
        <Button
          type="button"
          size="icon"
          variant={translationEnabled ? "secondary" : "ghost"}
          onClick={() => onTranslationChange(!translationEnabled)}
          aria-pressed={translationEnabled}
          aria-label={translationEnabled ? "Hide translation" : "Show translation"}
          title={translationEnabled ? "Hide translation" : "Show translation"}
        >
          {translationLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Languages className="h-4 w-4" />
          )}
        </Button>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground">From</span>
          <Select
            value={translationSourceLanguage}
            onValueChange={(value) =>
              onTranslationSourceChange(value as TranslationSourceLanguage)
            }
          >
            <SelectTrigger
              className="w-[150px]"
              aria-label="Translation source language"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TRANSLATION_SOURCES.map((source) => (
                <SelectItem key={source.id} value={source.id}>
                  {source.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-xs text-muted-foreground">To</span>
          <Select
            value={translationTarget}
            onValueChange={onTranslationTargetChange}
          >
            <SelectTrigger
              className="w-[140px]"
              aria-label="Translation target language"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TRANSLATION_TARGETS.map((target) => (
                <SelectItem key={target.code} value={target.code}>
                  {target.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {paused && (
        <p className="mt-2 text-xs text-muted-foreground">
          Paused — press play to resume from this sentence.
        </p>
      )}
    </div>
  );
}
